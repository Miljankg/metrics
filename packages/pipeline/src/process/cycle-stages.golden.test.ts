import { beforeAll, describe, expect, it } from 'vitest';
import type { RawRecord } from '../raw-store.ts';
import { pr, release, user } from '../sources/github/__fixtures__/pr-metrics.ts';
import {
  type PullRequestNode,
  RAW_SCHEMA_VERSION,
  type ReleaseNode,
} from '../sources/github/query.ts';
import { processWorkspace } from './__fixtures__/workspace.ts';

// #27: the cycle-time stages (coding, pickup, review, deploy) partition each PR's cycle time, also
// when its events come in an unusual order. Expected hours are worked out by hand (2026-11-DD HH:MM
// UTC); deployments are the releases below.
//
//  PR   first commit  opened     ready      first review  merged     deployed   shape
//  #11  02 09:00      02 10:00   -          02 12:00      02 15:00   02 18:00   in order
//  #12  01 08:00      01 09:00   03 09:00   01 10:00      03 12:00   03 18:00   reviewed, back to draft, ready again
//  #13  04 08:00      04 09:00   -          04 11:00      04 10:00   05 09:00   reviewed after the merge
//  #14  06 11:00      06 09:00   -          06 10:00      06 12:00   06 18:00   first commit dated after opening

const REPO = 'acme/stages';
const alice = user('alice');
const bob = user('bob');
const at = (day: string, time: string) => `2026-11-${day}T${time}:00Z`;

const PRS: PullRequestNode[] = [
  pr({
    number: 11,
    title: 'In order',
    author: alice,
    firstCommit: at('02', '09:00'),
    createdAt: at('02', '10:00'),
    mergedAt: at('02', '15:00'),
    additions: 1,
    deletions: 1,
    reviews: [[bob, at('02', '12:00'), 0]],
  }),
  pr({
    number: 12,
    title: 'Reviewed, then back to draft',
    author: alice,
    firstCommit: at('01', '08:00'),
    createdAt: at('01', '09:00'),
    ready: [at('03', '09:00')],
    mergedAt: at('03', '12:00'),
    additions: 1,
    deletions: 1,
    reviews: [[bob, at('01', '10:00'), 0]],
  }),
  pr({
    number: 13,
    title: 'Reviewed after the merge',
    author: alice,
    firstCommit: at('04', '08:00'),
    createdAt: at('04', '09:00'),
    mergedAt: at('04', '10:00'),
    additions: 1,
    deletions: 1,
    reviews: [[bob, at('04', '11:00'), 0]],
  }),
  pr({
    number: 14,
    title: 'First commit dated after opening',
    author: alice,
    firstCommit: at('06', '11:00'),
    createdAt: at('06', '09:00'),
    mergedAt: at('06', '12:00'),
    additions: 1,
    deletions: 1,
    reviews: [[bob, at('06', '10:00'), 0]],
  }),
];

const RELEASES: ReleaseNode[] = [
  release('v1.1.0', at('02', '18:00')),
  release('v1.2.0', at('03', '18:00')),
  release('v1.3.0', at('05', '09:00')),
  release('v1.4.0', at('06', '18:00')),
];

function records(): (RawRecord<PullRequestNode> | RawRecord<ReleaseNode>)[] {
  const base = {
    source: 'github',
    fetchedAt: '2026-11-10T05:00:00.000Z',
    schemaVersion: RAW_SCHEMA_VERSION,
  };
  return [
    ...PRS.map(
      (payload): RawRecord<PullRequestNode> => ({
        ...base,
        stream: 'pull_requests',
        id: `${REPO}#${payload.number}`,
        payload,
      }),
    ),
    ...RELEASES.map(
      (payload): RawRecord<ReleaseNode> => ({
        ...base,
        stream: 'releases',
        id: `${REPO}@${payload.tagName}`,
        payload,
      }),
    ),
  ];
}

const STAGES = ['coding_time', 'pickup_time', 'review_time', 'deploy_time'] as const;
type Hours = Record<(typeof STAGES)[number] | 'cycle_time', number>;

/** Hours per metric, by PR number. */
const EXPECTED: Record<number, Hours> = {
  11: { coding_time: 1, pickup_time: 2, review_time: 3, deploy_time: 3, cycle_time: 9 },
  // Before #27: coding 49 h (to the last ready) and review 50 h (from the first review) overlapped.
  12: { coding_time: 2, pickup_time: 0, review_time: 50, deploy_time: 6, cycle_time: 58 },
  // Before #27: pickup ran 2 h, past the merge into deploy time.
  13: { coding_time: 1, pickup_time: 1, review_time: 0, deploy_time: 23, cycle_time: 25 },
  // Before #27: pickup 1 h and review 2 h counted time before the first commit.
  14: { coding_time: 0, pickup_time: 0, review_time: 1, deploy_time: 6, cycle_time: 7 },
};

let byMetric: Map<string, Map<string, number>>;
let links: { pattern: string; label: string; url: string }[] = [];

beforeAll(async () => {
  const ws = await processWorkspace([REPO], [...STAGES, 'cycle_time']);
  await ws.raw.append(records());
  const manifest = await ws.run();
  links = manifest.sources[0]?.itemLinks ?? [];
  byMetric = new Map();
  for (const id of [...STAGES, 'cycle_time']) {
    const facts = await ws.facts(id);
    byMetric.set(id, new Map(facts.map((f) => [f.item_key, f.value])));
  }
});

const value = (id: string, n: number) => byMetric.get(id)?.get(`github:${REPO}#${n}`);

describe('cycle-time stages', () => {
  it.each(Object.entries(EXPECTED))('PR #%s: each stage as worked out by hand', (n, hours) => {
    for (const [id, expected] of Object.entries(hours)) {
      expect(value(id, Number(n)), id).toBeCloseTo(expected, 10);
    }
  });

  it('add up to the cycle time for every PR', () => {
    for (const n of Object.keys(EXPECTED).map(Number)) {
      const sum = STAGES.reduce((total, id) => total + (value(id, n) ?? Number.NaN), 0);
      expect(sum, `#${n}`).toBeCloseTo(value('cycle_time', n) ?? Number.NaN, 10);
    }
  });

  it('come with a link pattern that names and links each PR (020)', () => {
    const [link] = links;
    const groups = new RegExp(link?.pattern ?? '$^').exec(`github:${REPO}#12`)?.groups;
    expect(groups).toEqual({ repo: REPO, number: '12' });
    expect(link?.url).toBe('https://github.com/{repo}/pull/{number}');
  });
});
