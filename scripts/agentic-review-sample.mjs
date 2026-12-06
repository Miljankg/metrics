#!/usr/bin/env node
// Exports an anonymised sample of agentic code-review activity from GitHub, to design the review
// metrics against real shapes without sharing real content:
//   - pull requests with their reviews, review threads, thread comments and conversation comments;
//   - the runs, jobs and steps of the review workflow(s), with failure categories.
// Before anything is written, every text is analysed (agent signature, cost, model, hidden metrics
// marker, severity words) and then replaced with lorem ipsum. People become stable pseudonyms
// (user-1a2b3c4d), repositories become repo-xxxx, commit SHAs and node ids are hashed. The pseudonym
// map is written to a separate `<out>.private/` folder that you keep: share only `<out>/`.
//
// Zero dependencies, Node 24+. Token: GITHUB_TOKEN, else `gh auth token`. Read-only API calls.
//
//   node scripts/agentic-review-sample.mjs --repos org/repo-a,org/repo-b --workflow ai-review.yml \
//        --since 2026-10-01 --out review-sample --preview 5
//
// Run with --help for every option and --print-config for the default detection patterns.
// Why and what next: specs/021-agentic-review/research.md

import { execFileSync } from 'node:child_process';
import { createHmac, randomBytes } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { parseArgs } from 'node:util';

const SCRIPT_VERSION = 1;

const HELP = `Exports an anonymised sample of agentic code-review activity.

Options
  --repos <list>        owner/name[,owner/name…] (required)
  --workflow <list>     review workflow file(s) or id(s), e.g. ai-review.yml (optional; skips runs if absent)
  --since <date>        YYYY-MM-DD, default 60 days ago (pull requests updated / runs created since)
  --out <dir>           output folder to share, default review-sample
  --config <file>       JSON overriding the default patterns (see --print-config)
  --max-prs <n>         per repository, default 500
  --page-size <n>       pull requests per GraphQL page, default 5 (lower it if GitHub times out)
  --preview <n>         print n anonymised examples of each kind to the terminal to check them
  --print-config        print the default configuration and exit
  --try <file>          analyse and anonymise one comment saved in a local file, print both, and exit
                        (no GitHub calls): use it to check the patterns on a real comment
  --help

Environment
  GITHUB_TOKEN          token with read access (falls back to \`gh auth token\`)
  GITHUB_API_URL        default https://api.github.com (GitHub Enterprise Server: https://host/api/v3)
  GITHUB_GRAPHQL_URL    default <api>/graphql (GitHub Enterprise Server: https://host/api/graphql)
`;

/** Detection patterns. Regexes are strings, case-insensitive. Override any key with --config. */
const DEFAULT_CONFIG = {
  /** Logins (without "[bot]") whose reviews and comments are the review bot's. */
  reviewBots: ['github-actions', 'claude'],
  /** Bot logins that are not secret and are kept as they are; other bots get a pseudonym. */
  publicBots: [
    'github-actions',
    'claude',
    'cursor',
    'copilot',
    'copilot-pull-request-reviewer',
    'dependabot',
    'renovate',
    'coderabbitai',
    'codecov',
    'sonarcloud',
    'sonarqubecloud',
  ],
  /** A comment matching one of these was written by that agent (on a person's account or the bot's). */
  signatures: {
    claude: [
      '(?:posted|generated|written|reviewed|sent|created|authored)\\s+(?:by|with|via|using)\\s+\\W{0,4}claude',
      '🤖[^\\n]{0,60}\\bclaude\\b',
      '\\bclaude\\b[^\\n]{0,40}🤖',
    ],
    cursor: [
      '(?:posted|generated|written|reviewed|sent|created|authored)\\s+(?:by|with|via|using)\\s+\\W{0,4}cursor',
      '🤖[^\\n]{0,60}\\bcursor\\b',
      '\\bcursor\\b[^\\n]{0,40}🤖',
    ],
  },
  /** First capture group is the cost in USD. */
  cost: [
    '(?:cost|spent|spend|price)[^\\n$\\d]{0,30}\\$\\s?(\\d+(?:\\.\\d+)?)',
    '\\$\\s?(\\d+(?:\\.\\d+)?)\\s*(?:usd)?\\s*(?:cost|spent)',
  ],
  model:
    '(?:(?:us|eu|apac|global)\\.)?(?:anthropic\\.)?claude-(?:\\d[a-z0-9.:-]*|(?:opus|sonnet|haiku|instant)(?:-[a-z0-9.:]+)*)|\\b(?:opus|sonnet|haiku)[ -]?\\d(?:[.-]\\d)?\\b',
  /**
   * Name of a hidden marker carrying JSON, e.g. `<!-- agent-review-metrics {"cost_usd":0.42} -->`.
   * Numbers, booleans and model names in it are kept; other strings are dropped.
   */
  metaMarker: 'agent-review-metrics',
  /** Extra regexes: lines matching one are kept as they are (mentions, links, emails still scrubbed). */
  keepLines: [],
  /** Words kept inside lorem text: severity, category and reply vocabulary (no content). */
  keepWords: [
    'critical',
    'high',
    'medium',
    'low',
    'major',
    'minor',
    'nit',
    'nitpick',
    'blocker',
    'blocking',
    'severity',
    'priority',
    'p0',
    'p1',
    'p2',
    'p3',
    'bug',
    'security',
    'performance',
    'style',
    'test',
    'tests',
    'docs',
    'suggestion',
    'issue',
    'question',
    'praise',
    'info',
    'warning',
    'error',
    'optional',
    'required',
    'lgtm',
    'approve',
    'approved',
    'fixed',
    'done',
    'addressed',
    'resolved',
    'thanks',
    'ack',
    'agree',
    'disagree',
    'wontfix',
    "won't",
    'false',
    'positive',
    'intentional',
    'by design',
    'later',
    'followup',
    'follow-up',
    'todo',
  ],
  /** Failed-job annotation categories (first match wins; no match is "other"). */
  errorCategories: {
    timeout: 'timed? ?out|timeout|exceeded the maximum execution time',
    max_turns: 'max(?:imum)?[ _-]?turns',
    throttled:
      'throttl|rate.?limit|too many requests|\\b429\\b|overloaded|\\b529\\b|service ?unavailable|\\b503\\b',
    context_limit: 'context (?:window|length)|prompt is too long|too many tokens',
    auth: 'credential|unauthori[sz]ed|forbidden|\\b40[13]\\b|access.?denied|expired token|oidc',
    network: 'econnreset|etimedout|socket hang up|network|getaddrinfo',
    cancelled: 'operation was cancel+ed|cancel+ed',
    process_exit: 'process completed with exit code',
  },
};

const log = (line) => process.stderr.write(`${line}\n`);
const sleep = (ms) => new Promise((done) => setTimeout(done, ms));

// ---------------------------------------------------------------------------------------- options

const { values: args } = parseArgs({
  options: {
    repos: { type: 'string' },
    workflow: { type: 'string' },
    since: { type: 'string' },
    out: { type: 'string', default: 'review-sample' },
    config: { type: 'string' },
    'max-prs': { type: 'string', default: '500' },
    'page-size': { type: 'string', default: '5' },
    preview: { type: 'string', default: '0' },
    'print-config': { type: 'boolean', default: false },
    try: { type: 'string' },
    help: { type: 'boolean', default: false },
  },
});

if (args.help) {
  process.stdout.write(HELP);
  process.exit(0);
}
if (args['print-config']) {
  process.stdout.write(`${JSON.stringify(DEFAULT_CONFIG, null, 2)}\n`);
  process.exit(0);
}
if (!args.repos && !args.try) {
  process.stderr.write(HELP);
  process.exit(1);
}

const config = {
  ...DEFAULT_CONFIG,
  ...(args.config ? JSON.parse(await readFile(args.config, 'utf8')) : {}),
};
const repos = (args.repos ?? '')
  .split(',')
  .map((r) => r.trim())
  .filter(Boolean);
const workflows = (args.workflow ?? '')
  .split(',')
  .map((w) => w.trim())
  .filter(Boolean);
const since = args.since
  ? new Date(`${args.since}T00:00:00Z`)
  : new Date(Date.now() - 60 * 24 * 60 * 60 * 1000);
if (Number.isNaN(since.getTime())) throw new Error(`--since is not a date: ${args.since}`);
const maxPrs = Number(args['max-prs']);
const pageSize = Number(args['page-size']);
const previewCount = Number(args.preview);
const outDir = resolve(args.out);
const privateDir = `${outDir}.private`;

const API = (process.env.GITHUB_API_URL ?? 'https://api.github.com').replace(/\/$/, '');
const GRAPHQL = process.env.GITHUB_GRAPHQL_URL ?? `${API}/graphql`;
let token = process.env.GITHUB_TOKEN;

function ghToken() {
  try {
    return execFileSync('gh', ['auth', 'token'], { encoding: 'utf8' }).trim();
  } catch {
    throw new Error('Set GITHUB_TOKEN or sign in with `gh auth login`.');
  }
}

// ---------------------------------------------------------------------------------- pseudonyms

if (!args.try) await mkdir(privateDir, { recursive: true });
const pseudonymFile = join(privateDir, 'pseudonyms.json');
const pseudonyms = await readFile(args.try ? '' : pseudonymFile, 'utf8')
  .then((text) => JSON.parse(text))
  .catch(() => ({ salt: randomBytes(32).toString('hex'), map: {} }));

/** A stable keyed hash: the same value gets the same hash on every run; it can't be reversed. */
const hash = (value, length = 12) =>
  createHmac('sha256', pseudonyms.salt).update(String(value)).digest('hex').slice(0, length);

/** A readable pseudonym, recorded in the private map so you can look people up locally. */
function alias(prefix, value) {
  const name = `${prefix}-${hash(`${prefix}:${String(value).toLowerCase()}`, 8)}`;
  pseudonyms.map[name] = String(value);
  return name;
}

const lower = (list) => new Set(list.map((s) => s.toLowerCase()));
const reviewBots = lower(config.reviewBots);
const publicBots = lower(config.publicBots);
const commonBranches = new Set(['main', 'master', 'develop', 'development', 'dev', 'trunk']);

/** { id, kind }: kind is review-bot | bot | user | ghost. */
function actor(a) {
  if (!a?.login) return { id: 'ghost', kind: 'ghost' };
  const login = a.login.replace(/\[bot\]$/i, '');
  const isBot = a.__typename === 'Bot' || a.type === 'Bot' || /\[bot\]$/i.test(a.login);
  const visible = isBot && publicBots.has(login.toLowerCase());
  if (reviewBots.has(login.toLowerCase())) {
    return { id: visible ? login : alias('review-bot', login), kind: 'review-bot' };
  }
  if (isBot) return { id: visible ? login : alias('bot', login), kind: 'bot' };
  return { id: alias('user', login), kind: 'user' };
}

const branch = (name) => (!name ? null : commonBranches.has(name) ? name : alias('branch', name));

function path(p) {
  if (!p) return null;
  const parts = p.split('/');
  const file = parts.pop() ?? '';
  const ext = file.includes('.') ? file.slice(file.lastIndexOf('.')) : '';
  return [...parts.map((d) => `d-${hash(d, 4)}`), `f-${hash(file, 6)}${ext}`].join('/');
}

// ------------------------------------------------------------------------------ text: analyse

const rx = (source, flags = 'iu') => new RegExp(source, flags);
const signatureRx = Object.entries(config.signatures).map(([agent, list]) => [
  agent,
  list.map((s) => rx(s)),
]);
const costRx = config.cost.map((s) => rx(s));
const modelRx = rx(config.model, 'giu');
const keepLineRx = config.keepLines.map((s) => rx(s));
const keepWords = lower(config.keepWords);
const markerRx = new RegExp(
  `<!--\\s*${config.metaMarker.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}:?\\s*([\\s\\S]*?)-->`,
  'i',
);

/** What a text tells us, read before it is replaced. */
function analyse(body) {
  const text = body ?? '';
  const agent = signatureRx.find(([, list]) => list.some((r) => r.test(text)))?.[0] ?? null;
  let cost = null;
  for (const r of costRx) {
    const m = text.match(r);
    if (m?.[1]) {
      cost = Number(m[1]);
      break;
    }
  }
  const models = [...new Set([...text.matchAll(modelRx)].map((m) => m[0].toLowerCase()))];
  const marker = text.match(markerRx);
  const meta = marker ? safeMeta(marker[1]) : null;
  const words = (text.match(/[\p{L}\p{N}']+/gu) ?? []).map((w) => w.toLowerCase());
  return {
    agent,
    cost,
    models,
    meta,
    severityWords: [...new Set(words.filter((w) => keepWords.has(w)))],
    hasSuggestion: /```suggestion/i.test(text),
    hasCode: /```/.test(text),
    chars: text.length,
    words: words.length,
    lines: text ? text.split('\n').length : 0,
  };
}

/** The marker's JSON with only numbers, booleans and model names left. */
function safeMeta(raw) {
  try {
    return clean(JSON.parse(raw.trim()));
  } catch {
    return { unparsed: true };
  }
  function clean(v) {
    if (typeof v === 'number' || typeof v === 'boolean' || v === null) return v;
    if (typeof v === 'string') {
      modelRx.lastIndex = 0;
      return modelRx.test(v) || /^\d{4}-\d{2}-\d{2}T[\d:.]+Z$/.test(v) ? v : '<text>';
    }
    if (Array.isArray(v)) return v.map(clean);
    if (typeof v === 'object') {
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clean(x)]));
    }
    return '<text>';
  }
}

// ------------------------------------------------------------------------------- text: redact

const LOREM =
  'lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua enim ad minim veniam quis nostrud exercitation ullamco laboris nisi aliquip ex ea commodo consequat'.split(
    ' ',
  );
let loremIndex = 0;
const lorem = () => LOREM[loremIndex++ % LOREM.length];

/** Mentions, links and emails never survive, even on kept lines. */
function scrub(line) {
  return line
    .replace(/https?:\/\/[^\s)\]>"']+/g, '<url>')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '<email>')
    .replace(/(^|[^\w`])@([A-Za-z0-9-]+(?:\[bot\])?)/g, (_, pre, login) => {
      return `${pre}@${actor({ login, __typename: login.endsWith('[bot]') ? 'Bot' : 'User' }).id}`;
    });
}

const PLACEHOLDER = /<url>|<email>|@(?:user|bot|review-bot)-[0-9a-f]{8}/;
/** Markdown's HTML tags carry structure (folded sections), not content. */
const HTML_TAG =
  /^<\/?(?:details|summary|br|hr|b|i|em|strong|code|pre|sub|sup|p|ul|ol|li|table|thead|tbody|tr|th|td|blockquote|kbd)\/?>$/i;

function loremWord(token) {
  // Keep punctuation, emoji and markdown around the word; keep vocabulary words; replace the rest.
  if (PLACEHOLDER.test(token) || HTML_TAG.test(token)) return token;
  const m = token.match(/^([^\p{L}\p{N}]*)(.*?)([^\p{L}\p{N}]*)$/u);
  if (!m?.[2]) return token;
  const [, pre, core, post] = m;
  return keepWords.has(core.toLowerCase()) ? token : `${pre}${lorem()}${post}`;
}

/** The same shape (lines, markdown, emoji, word count), none of the words. */
function redact(body) {
  if (!body) return body ?? null;
  const marker = `<!-- ${config.metaMarker} … -->`;
  // HTML comments can span lines: replace them first, the metrics marker with its own placeholder.
  const withoutComments = body
    .replace(new RegExp(markerRx.source, 'gi'), marker)
    .replace(/<!--(?![^\n]*… -->)[\s\S]*?-->/g, '<!-- … -->');
  let inFence = false;
  return withoutComments
    .split('\n')
    .map((raw) => {
      const line = scrub(raw);
      if (/^\s*(```|~~~)/.test(line)) {
        inFence = !inFence;
        return line.replace(/^(\s*(?:```|~~~)[\w+-]*).*$/, '$1');
      }
      if (line.trim() === marker || (!inFence && isKeptLine(raw))) return line;
      return line
        .split(/(\s+)/)
        .map((t) => (/^\s*$/.test(t) ? t : loremWord(t)))
        .join('');
    })
    .join('\n');
}

function isKeptLine(line) {
  if (signatureRx.some(([, list]) => list.some((r) => r.test(line)))) return true;
  if (costRx.some((r) => r.test(line))) return true;
  modelRx.lastIndex = 0;
  if (modelRx.test(line) && /model/i.test(line) && line.length < 160) return true;
  return keepLineRx.some((r) => r.test(line));
}

/** A body as written to the sample: analysis plus the lorem text. */
const text = (body) => ({ text: analyse(body), body: redact(body) });

// --------------------------------------------------------------------------------------- HTTP

let lastRest = { remaining: Infinity, reset: 0 };

async function request(url, init, attempt = 0) {
  token ||= ghToken();
  const response = await fetch(url, {
    ...init,
    headers: {
      authorization: `Bearer ${token}`,
      accept: 'application/vnd.github+json',
      'x-github-api-version': '2022-11-28',
      'user-agent': 'agentic-review-sample',
      ...init?.headers,
    },
  });
  const retryAfter = Number(response.headers.get('retry-after'));
  const remaining = Number(response.headers.get('x-ratelimit-remaining'));
  const reset = Number(response.headers.get('x-ratelimit-reset'));
  if (!Number.isNaN(remaining)) lastRest = { remaining, reset };
  const limited =
    response.status === 429 || (response.status === 403 && (retryAfter || remaining === 0));
  if ((limited || response.status >= 502) && attempt < 6) {
    const wait = retryAfter
      ? retryAfter * 1000
      : remaining === 0
        ? Math.max(1000, reset * 1000 - Date.now() + 1000)
        : 2 ** attempt * 2000;
    log(`  … GitHub asked to slow down (${response.status}); waiting ${Math.round(wait / 1000)} s`);
    await sleep(wait);
    return request(url, init, attempt + 1);
  }
  return response;
}

async function rest(pathAndQuery) {
  if (lastRest.remaining < 50) {
    const wait = Math.max(0, lastRest.reset * 1000 - Date.now()) + 1000;
    log(`  … REST rate limit low; waiting ${Math.round(wait / 1000)} s`);
    await sleep(wait);
  }
  const response = await request(`${API}${pathAndQuery}`);
  if (response.status === 404) return null;
  if (!response.ok)
    throw new Error(`GET ${pathAndQuery}: ${response.status} ${await response.text()}`);
  return response.json();
}

async function graphql(query, variables) {
  const response = await request(GRAPHQL, {
    method: 'POST',
    body: JSON.stringify({ query, variables }),
    headers: { 'content-type': 'application/json' },
  });
  if (!response.ok) throw new Error(`GraphQL: ${response.status} ${await response.text()}`);
  const json = await response.json();
  if (json.errors?.length) throw new Error(`GraphQL: ${JSON.stringify(json.errors).slice(0, 500)}`);
  const limit = json.data?.rateLimit;
  if (limit && limit.remaining < 200) {
    const wait = Math.max(0, new Date(limit.resetAt).getTime() - Date.now()) + 1000;
    log(`  … GraphQL rate limit low; waiting ${Math.round(wait / 1000)} s`);
    await sleep(wait);
  }
  return json.data;
}

async function pool(items, size, work) {
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await work(items[i]);
    }
  });
  await Promise.all(workers);
  return results;
}

// ------------------------------------------------------------------------------ pull requests

const ACTOR = '__typename login';
const PULL_REQUESTS_QUERY = `
query ($owner: String!, $name: String!, $first: Int!, $after: String) {
  rateLimit { cost remaining resetAt }
  repository(owner: $owner, name: $name) {
    pullRequests(first: $first, after: $after, orderBy: { field: UPDATED_AT, direction: DESC }) {
      pageInfo { hasNextPage endCursor }
      nodes {
        id number title state isDraft createdAt updatedAt mergedAt closedAt baseRefName
        additions deletions changedFiles
        author { ${ACTOR} }
        commits(last: 100) { totalCount nodes { commit { oid committedDate authoredDate } } }
        timelineItems(itemTypes: [READY_FOR_REVIEW_EVENT], last: 10) {
          nodes { ... on ReadyForReviewEvent { createdAt } }
        }
        reviews(first: 50) {
          totalCount
          nodes { id state submittedAt createdAt body author { ${ACTOR} } commit { oid } comments { totalCount } }
        }
        reviewThreads(first: 100) {
          totalCount
          nodes {
            id isResolved isOutdated isCollapsed path line originalLine diffSide subjectType
            resolvedBy { login }
            comments(first: 30) {
              totalCount
              nodes { id createdAt body outdated author { ${ACTOR} } replyTo { id } pullRequestReview { id } }
            }
          }
        }
        comments(first: 100) { totalCount nodes { id createdAt body author { ${ACTOR} } } }
      }
    }
  }
}`;

/** Who wrote a comment, as the metrics will count it: review-bot, agent, human or bot. */
function by(author, analysis) {
  if (author.kind === 'review-bot') return 'review-bot';
  if (author.kind === 'bot' || author.kind === 'ghost') return author.kind;
  return analysis.agent ? 'agent' : 'human';
}

function mapPullRequest(repoAlias, pr) {
  const truncated = {};
  const note = (key, conn, got) => {
    if (conn.totalCount > got) truncated[key] = conn.totalCount;
  };
  note('commits', pr.commits, pr.commits.nodes.length);
  note('reviews', pr.reviews, pr.reviews.nodes.length);
  note('threads', pr.reviewThreads, pr.reviewThreads.nodes.length);
  note('comments', pr.comments, pr.comments.nodes.length);

  const reviews = pr.reviews.nodes.map((r) => {
    const author = actor(r.author);
    const t = text(r.body);
    return {
      id: hash(r.id),
      state: r.state,
      createdAt: r.createdAt,
      submittedAt: r.submittedAt,
      author,
      by: by(author, t.text),
      commit: r.commit ? hash(r.commit.oid) : null,
      inlineComments: r.comments.totalCount,
      ...t,
    };
  });
  const threads = pr.reviewThreads.nodes.map((th) => {
    if (th.comments.totalCount > th.comments.nodes.length) {
      truncated.threadComments = (truncated.threadComments ?? 0) + 1;
    }
    return {
      id: hash(th.id),
      isResolved: th.isResolved,
      isOutdated: th.isOutdated,
      isCollapsed: th.isCollapsed,
      resolvedBy: th.resolvedBy ? actor({ ...th.resolvedBy, __typename: 'User' }) : null,
      path: path(th.path),
      line: th.line,
      originalLine: th.originalLine,
      diffSide: th.diffSide,
      subjectType: th.subjectType,
      commentCount: th.comments.totalCount,
      comments: th.comments.nodes.map((c) => {
        const author = actor(c.author);
        const t = text(c.body);
        return {
          id: hash(c.id),
          createdAt: c.createdAt,
          author,
          by: by(author, t.text),
          replyTo: c.replyTo ? hash(c.replyTo.id) : null,
          review: c.pullRequestReview ? hash(c.pullRequestReview.id) : null,
          outdated: c.outdated,
          ...t,
        };
      }),
    };
  });
  // A resolver is recorded by login only: mark it the way its comments are marked, if it wrote any.
  for (const th of threads) {
    if (th.resolvedBy) {
      const own = th.comments.filter((c) => c.author.id === th.resolvedBy.id).at(-1);
      th.resolvedBy.by = own?.by ?? (th.resolvedBy.kind === 'user' ? 'human' : th.resolvedBy.kind);
    }
  }
  const comments = pr.comments.nodes.map((c) => {
    const author = actor(c.author);
    const t = text(c.body);
    return { id: hash(c.id), createdAt: c.createdAt, author, by: by(author, t.text), ...t };
  });
  return {
    repo: repoAlias,
    number: pr.number,
    id: hash(pr.id),
    title: redact(pr.title),
    state: pr.state,
    isDraft: pr.isDraft,
    createdAt: pr.createdAt,
    updatedAt: pr.updatedAt,
    mergedAt: pr.mergedAt,
    closedAt: pr.closedAt,
    baseRef: branch(pr.baseRefName),
    additions: pr.additions,
    deletions: pr.deletions,
    changedFiles: pr.changedFiles,
    author: actor(pr.author),
    readyForReviewAt: pr.timelineItems.nodes.map((n) => n?.createdAt).filter(Boolean),
    commits: pr.commits.nodes.map((n) => ({
      oid: hash(n.commit.oid),
      authoredAt: n.commit.authoredDate,
      committedAt: n.commit.committedDate,
    })),
    reviews,
    threads,
    comments,
    truncated,
  };
}

async function collectPullRequests(repo) {
  const [owner, name] = repo.split('/');
  const repoAlias = alias('repo', repo);
  const out = [];
  let after = null;
  for (;;) {
    const data = await graphql(PULL_REQUESTS_QUERY, { owner, name, first: pageSize, after });
    const conn = data.repository?.pullRequests;
    if (!conn) throw new Error(`${repo}: repository not found or no access`);
    let done = false;
    for (const pr of conn.nodes) {
      if (new Date(pr.updatedAt) < since || out.length >= maxPrs) {
        done = true;
        break;
      }
      out.push(mapPullRequest(repoAlias, pr));
    }
    log(`  ${repoAlias}: ${out.length} pull requests`);
    if (done || !conn.pageInfo.hasNextPage) break;
    after = conn.pageInfo.endCursor;
  }
  return out;
}

// ------------------------------------------------------------------------------ workflow runs

const WEEK = 7 * 24 * 60 * 60 * 1000;
const stamp = (d) => d.toISOString().replace(/\.\d{3}Z$/, 'Z');
const categoryRx = Object.entries(config.errorCategories).map(([k, s]) => [k, rx(s)]);
const failed = new Set(['failure', 'timed_out', 'cancelled', 'startup_failure']);

function stepName(n) {
  // Unnamed `run:` steps are named after their command: keep that it was a command, not what.
  return /^Run /.test(n) && !/^Run [\w-]+\/[\w.-]+@/.test(n) ? `Run <command ${hash(n, 6)}>` : n;
}

function runner(labels) {
  return (labels ?? []).map((l) =>
    /^(ubuntu|windows|macos)-|^self-hosted$|^(linux|x64|arm64)$/i.test(l)
      ? l
      : `label-${hash(l, 6)}`,
  );
}

async function pages(pathAndQuery, key) {
  const items = [];
  for (let page = 1; ; page++) {
    const sep = pathAndQuery.includes('?') ? '&' : '?';
    const data = await rest(`${pathAndQuery}${sep}per_page=100&page=${page}`);
    if (!data) return null;
    items.push(...data[key]);
    if (data[key].length < 100 || items.length >= (data.total_count ?? Infinity)) return items;
  }
}

async function jobRecord(repo, job) {
  let errors = [];
  if (failed.has(job.conclusion)) {
    const annotations = (await rest(`/repos/${repo}/check-runs/${job.id}/annotations`)) ?? [];
    errors = annotations.map((a) => {
      const message = `${a.title ?? ''} ${a.message ?? ''}`;
      return {
        level: a.annotation_level,
        category: categoryRx.find(([, r]) => r.test(message))?.[0] ?? 'other',
      };
    });
  }
  const failedStep = (job.steps ?? []).find((s) => failed.has(s.conclusion));
  return {
    id: job.id,
    attempt: job.run_attempt,
    name: job.name,
    status: job.status,
    conclusion: job.conclusion,
    createdAt: job.created_at,
    startedAt: job.started_at,
    completedAt: job.completed_at,
    runner: runner(job.labels),
    failedStep: failedStep ? stepName(failedStep.name) : null,
    errors,
    steps: (job.steps ?? []).map((s) => ({
      number: s.number,
      name: stepName(s.name),
      conclusion: s.conclusion,
      startedAt: s.started_at,
      completedAt: s.completed_at,
    })),
  };
}

async function collectRuns(repo, workflow) {
  const repoAlias = alias('repo', repo);
  const base = `/repos/${repo}/actions/workflows/${encodeURIComponent(workflow)}/runs`;
  const runs = new Map();
  for (let end = Date.now(); end > since.getTime(); end -= WEEK) {
    const start = Math.max(since.getTime(), end - WEEK);
    const window = `${stamp(new Date(start))}..${stamp(new Date(end))}`;
    const list = await pages(`${base}?created=${encodeURIComponent(window)}`, 'workflow_runs');
    if (list === null) {
      log(`  ${repoAlias}/${workflow}: workflow not found, skipped`);
      return [];
    }
    if (list.length >= 1000)
      log(`  ! ${repoAlias}/${workflow}: over 1000 runs in ${window}, some missed`);
    for (const run of list) runs.set(run.id, run);
  }
  log(`  ${repoAlias}/${workflow}: ${runs.size} runs; reading jobs…`);
  let done = 0;
  return pool([...runs.values()], 4, async (run) => {
    const [jobs, artifacts] = await Promise.all([
      pages(`/repos/${repo}/actions/runs/${run.id}/jobs?filter=all`, 'jobs'),
      rest(`/repos/${repo}/actions/runs/${run.id}/artifacts?per_page=100`),
    ]);
    if (++done % 50 === 0) log(`    ${done}/${runs.size}`);
    return {
      repo: repoAlias,
      workflow,
      id: run.id,
      runNumber: run.run_number,
      attempt: run.run_attempt,
      event: run.event,
      status: run.status,
      conclusion: run.conclusion,
      createdAt: run.created_at,
      startedAt: run.run_started_at,
      updatedAt: run.updated_at,
      headSha: hash(run.head_sha),
      headBranch: branch(run.head_branch),
      pullRequests: (run.pull_requests ?? []).map((p) => p.number),
      actor: actor(run.actor),
      triggeringActor: actor(run.triggering_actor),
      artifacts: (artifacts?.artifacts ?? []).map((a) => ({
        name: a.name,
        bytes: a.size_in_bytes,
        expired: a.expired,
      })),
      jobs: await Promise.all((jobs ?? []).map((j) => jobRecord(repo, j))),
    };
  });
}

// ------------------------------------------------------------------------------------ summary

const count = (list, key) =>
  list.reduce((acc, x) => {
    const k = String(key(x));
    acc[k] = (acc[k] ?? 0) + 1;
    return acc;
  }, {});

const median = (xs) => {
  const s = xs.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  return s.length ? s[Math.floor((s.length - 1) / 2)] : null;
};
const minutes = (a, b) => (a && b ? (new Date(b) - new Date(a)) / 60000 : Number.NaN);

/** How a thread ended, mechanically: who replied and whether it was resolved. */
function threadOutcome(th, pr) {
  const replies = th.comments.slice(1);
  const kinds = new Set(replies.map((c) => c.by));
  const replied = kinds.has('human') ? 'human' : kinds.size ? 'agent-or-bot' : 'none';
  if (th.isResolved) {
    return replied === 'none' ? 'resolved, no reply' : `resolved after ${replied} reply`;
  }
  if (pr.state !== 'OPEN') return th.isOutdated ? 'left open, code changed' : 'left open at close';
  return th.isOutdated ? 'open, code changed' : 'open';
}

function summarise(prs, runs) {
  const reviews = prs.flatMap((p) => p.reviews);
  const botReviews = reviews.filter((r) => r.by === 'review-bot');
  const threads = prs.flatMap((p) => p.threads.map((th) => ({ th, pr: p })));
  const opened = (k) => threads.filter(({ th }) => th.comments[0]?.by === k);
  const allComments = [
    ...prs.flatMap((p) => p.threads.flatMap((th) => th.comments)),
    ...prs.flatMap((p) => p.comments),
    ...reviews.filter((r) => r.body),
  ];
  const jobsByName = Object.groupBy(
    runs.flatMap((r) => r.jobs),
    (j) => j.name,
  );
  return {
    pullRequests: prs.length,
    pullRequestsReviewedByBot: prs.filter((p) => p.reviews.some((r) => r.by === 'review-bot'))
      .length,
    reviewsBy: count(reviews, (r) => (r.by === 'agent' ? `agent:${r.text.agent}` : r.by)),
    reviewBot: {
      reviews: botReviews.length,
      withCost: botReviews.filter((r) => r.text.cost !== null || r.text.meta).length,
      withModel: botReviews.filter((r) => r.text.models.length).length,
      withMarker: botReviews.filter((r) => r.text.meta).length,
      models: count(
        botReviews.flatMap((r) => r.text.models),
        (m) => m,
      ),
      medianCostUsd: median(
        botReviews.map((r) => r.text.meta?.cost_usd ?? r.text.cost ?? Number.NaN),
      ),
    },
    commentsBy: count(allComments, (c) => (c.by === 'agent' ? `agent:${c.text.agent}` : c.by)),
    threadsOpenedBy: count(threads, ({ th }) => {
      const first = th.comments[0];
      return first?.by === 'agent' ? `agent:${first.text.agent}` : (first?.by ?? 'unknown');
    }),
    reviewBotThreadOutcomes: count(opened('review-bot'), ({ th, pr }) => threadOutcome(th, pr)),
    agentThreadOutcomes: count(opened('agent'), ({ th, pr }) => threadOutcome(th, pr)),
    humanThreadOutcomes: count(opened('human'), ({ th, pr }) => threadOutcome(th, pr)),
    runs: runs.length,
    runConclusions: count(runs, (r) => r.conclusion),
    jobs: Object.fromEntries(
      Object.entries(jobsByName).map(([name, jobs]) => [
        name,
        {
          runs: jobs.length,
          conclusions: count(jobs, (j) => j.conclusion),
          medianMinutes: median(jobs.map((j) => minutes(j.startedAt, j.completedAt))),
          medianQueueMinutes: median(jobs.map((j) => minutes(j.createdAt, j.startedAt))),
          errorCategories: count(
            jobs.flatMap((j) => j.errors),
            (e) => e.category,
          ),
        },
      ]),
    ),
    artifactNames: count(
      runs.flatMap((r) => r.artifacts),
      (a) => a.name,
    ),
    truncatedPullRequests: prs.filter((p) => Object.keys(p.truncated).length).length,
  };
}

function preview(prs) {
  if (!previewCount) return;
  const show = (title, items) => {
    log(`\n=== ${title} (${items.length}) ===`);
    for (const item of items.slice(0, previewCount)) {
      log(`--- by ${item.by}${item.text.agent ? ` (${item.text.agent})` : ''}`);
      log(`analysis: ${JSON.stringify(item.text)}`);
      log(item.body ?? '(empty)');
    }
  };
  const reviews = prs.flatMap((p) => p.reviews).filter((r) => r.body);
  const threadComments = prs.flatMap((p) => p.threads.flatMap((th) => th.comments));
  show(
    'Review-bot review summaries',
    reviews.filter((r) => r.by === 'review-bot'),
  );
  show(
    'Review-bot inline comments',
    threadComments.filter((c) => c.by === 'review-bot'),
  );
  show('Agent-signed comments (on people’s accounts)', [
    ...threadComments.filter((c) => c.by === 'agent'),
    ...reviews.filter((r) => r.by === 'agent'),
  ]);
  show(
    'Human comments',
    threadComments.filter((c) => c.by === 'human'),
  );
  log('\nCheck that nothing above is real text before you share the output folder.');
}

// --------------------------------------------------------------------------------------- main

if (args.try) {
  const body = await readFile(args.try, 'utf8');
  process.stdout.write(`${JSON.stringify(analyse(body), null, 2)}\n\n${redact(body)}
`);
  process.exit(0);
}

await mkdir(outDir, { recursive: true });
log(`Since ${stamp(since)}; writing to ${outDir}`);

const prs = [];
for (const repo of repos) {
  log(`Pull requests of ${alias('repo', repo)}…`);
  prs.push(...(await collectPullRequests(repo)));
}
const runs = [];
for (const repo of repos) {
  for (const workflow of workflows) {
    log(`Runs of ${alias('repo', repo)}/${workflow}…`);
    runs.push(...(await collectRuns(repo, workflow)));
  }
}

const ndjson = (rows) => rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '');
const summary = summarise(prs, runs);
const { reviewBots: _r, publicBots: _p, ...patterns } = config;

/** Real names that still appear in the output (whole words, case-insensitive): should be none. */
function leaks(output) {
  const haystack = output.toLowerCase();
  const terms = new Set(
    Object.values(pseudonyms.map).flatMap((v) => [v, ...v.split('/')].map((t) => t.toLowerCase())),
  );
  return [...terms].filter((t) => {
    if (t.length < 4 || commonBranches.has(t) || publicBots.has(t)) return false;
    const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`(^|[^\\w-])${escaped}($|[^\\w-])`).test(haystack);
  });
}
const found = leaks(`${ndjson(prs)}${ndjson(runs)}`);
await writeFile(join(outDir, 'pull_requests.ndjson'), ndjson(prs));
await writeFile(join(outDir, 'workflow_runs.ndjson'), ndjson(runs));
await writeFile(join(outDir, 'summary.json'), `${JSON.stringify(summary, null, 2)}\n`);
await writeFile(
  join(outDir, 'manifest.json'),
  `${JSON.stringify(
    {
      scriptVersion: SCRIPT_VERSION,
      generatedAt: stamp(new Date()),
      since: stamp(since),
      repos: repos.map((r) => alias('repo', r)),
      workflows,
      reviewBots: config.reviewBots.map((b) =>
        publicBots.has(b.toLowerCase()) ? b : alias('review-bot', b),
      ),
      patterns,
      files: ['pull_requests.ndjson', 'workflow_runs.ndjson', 'summary.json'],
    },
    null,
    2,
  )}\n`,
);
await writeFile(pseudonymFile, `${JSON.stringify(pseudonyms, null, 2)}\n`);

preview(prs);
log(`\n${JSON.stringify(summary, null, 2)}`);
if (found.length) {
  log(`\n!! ${found.length} real name(s) still appear in the output: ${found.join(', ')}`);
  log(
    '!! Do not share it yet: add the words around them to the patterns or tell me where they are.',
  );
  process.exit(2);
}
log(
  `\nDone. Share ${outDir} (after checking it). Keep ${privateDir} to yourself: it maps pseudonyms back.`,
);
