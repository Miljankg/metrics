import type { RawRecord } from '../../raw-store.ts';
import { actor } from './map.ts';
import type { ReleaseNode } from './query.ts';

// GitHub releases → generic-model `deployment` rows (006 research R3, ADR-0014).
// GitHub has no notion of "deployed to production" for a library, so a production deployment is:
//   - a published, non-draft, non-prerelease release,
//   - on the main line: its version is not lower than an earlier stable release of the same package
//     (a lower version published later is a backport from a maintenance branch),
//   - with releases of one repository published within CLUSTER_MS of each other counted as one
//     deployment (monorepos publish many packages at once),
//   - and, where the installation sets a release-tag pattern for the repository, only releases whose
//     tag matches it (a monorepo's side packages are not the product).

export const CLUSTER_MS = 15 * 60 * 1000;

export interface DeploymentRow {
  key: string;
  source: 'github';
  repo: string;
  environment: 'production';
  deployed_at: string;
  /** Release tags shipped together in this deployment. */
  tags: string[];
  actor_id: string;
}

interface Release {
  repo: string;
  tag: string;
  publishedAt: string;
  actorId: string;
}

type Version = [number, number, number];

/** `v8.3.8` → ['', 8.3.8]; `@astrojs/node@11.1.14` → ['@astrojs/node', 11.1.14]; else null. */
export function parseTag(tag: string): { pkg: string; version: Version } | null {
  const match = /^(?:(.+)@)?v?(\d+)\.(\d+)\.(\d+)$/.exec(tag);
  if (!match) return null;
  return { pkg: match[1] ?? '', version: [Number(match[2]), Number(match[3]), Number(match[4])] };
}

const lower = (a: Version, b: Version) =>
  a[0] !== b[0] ? a[0] < b[0] : a[1] !== b[1] ? a[1] < b[1] : a[2] < b[2];

export function deriveDeployments(
  records: readonly RawRecord<ReleaseNode>[],
  /** Per repository, a regular expression for the tags that count (installation config). */
  releaseTags: Readonly<Record<string, string>> = {},
): DeploymentRow[] {
  const patterns = new Map(Object.entries(releaseTags).map(([repo, p]) => [repo, new RegExp(p)]));
  const releases: Release[] = records
    .filter((r) => !r.payload.isDraft && !r.payload.isPrerelease && r.payload.publishedAt)
    .map((r) => ({
      // Record ids are `<owner>/<repo>@<tag>` (collect.ts); tags may contain '@' themselves.
      repo: r.id.slice(0, r.id.length - r.payload.tagName.length - 1),
      tag: r.payload.tagName,
      publishedAt: r.payload.publishedAt as string,
      actorId: actor(r.payload.author).id,
    }))
    .filter((r) => patterns.get(r.repo)?.test(r.tag) ?? true)
    .sort((a, b) => a.publishedAt.localeCompare(b.publishedAt) || a.tag.localeCompare(b.tag));

  const highest = new Map<string, Version>();
  const mainLine = releases.filter((release) => {
    const parsed = parseTag(release.tag);
    if (!parsed) return true;
    const key = `${release.repo} ${parsed.pkg}`;
    const best = highest.get(key);
    if (best && lower(parsed.version, best)) return false; // backport
    highest.set(key, parsed.version);
    return true;
  });

  const deployments: DeploymentRow[] = [];
  const last = new Map<string, { row: DeploymentRow; at: number }>();
  for (const release of mainLine) {
    const at = Date.parse(release.publishedAt);
    const open = last.get(release.repo);
    if (open && at - open.at <= CLUSTER_MS) {
      open.row.tags.push(release.tag);
      open.at = at;
      continue;
    }
    const row: DeploymentRow = {
      key: `github:${release.repo}:deploy:${release.publishedAt}`,
      source: 'github',
      repo: release.repo,
      environment: 'production',
      deployed_at: release.publishedAt,
      tags: [release.tag],
      actor_id: release.actorId,
    };
    deployments.push(row);
    last.set(release.repo, { row, at });
  }
  return deployments;
}
