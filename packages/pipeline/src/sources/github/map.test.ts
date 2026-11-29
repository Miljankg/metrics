import { describe, expect, it } from 'vitest';
import { fixtureRawRecords } from './__fixtures__/pull-requests.ts';
import { mapPullRequest } from './map.ts';

const mapped = new Map(
  fixtureRawRecords().map((record) => [record.payload.number, mapPullRequest(record)]),
);
const get = (n: number) => {
  const result = mapped.get(n);
  if (!result) throw new Error(`fixture PR #${n} missing`);
  return result;
};

describe('mapPullRequest', () => {
  it('maps identity, state, author and labels into the pull_request entity', () => {
    expect(get(1).pullRequest).toEqual({
      key: 'github:acme/web#1',
      source: 'github',
      source_id: 'acme/web#1',
      repo: 'acme/web',
      number: 1,
      state: 'merged',
      is_draft: false,
      author_id: 'U_alice',
      author_login: 'alice',
      author_is_bot: false,
      labels: ['bug'],
      created_at: '2026-11-01T10:00:00Z',
      ready_for_review_at: null,
      merged_at: '2026-11-20T10:00:00Z',
      closed_at: '2026-11-20T10:00:00Z',
      updated_at: '2026-11-20T10:00:00Z',
    });
  });

  it('uses the latest ready-for-review event', () => {
    expect(get(2).pullRequest.ready_for_review_at).toBe('2026-11-03T09:00:00Z');
    expect(get(3).pullRequest.ready_for_review_at).toBe('2026-11-05T12:00:00Z');
  });

  it('maps reviews and marks bot reviewers', () => {
    expect(get(1).reviews).toEqual([
      {
        key: 'github:PRR_1_0',
        pull_request_key: 'github:acme/web#1',
        reviewer_id: 'B_renovate',
        reviewer_login: 'renovate',
        reviewer_is_bot: true,
        state: 'COMMENTED',
        submitted_at: '2026-11-01T10:05:00Z',
      },
      expect.objectContaining({ reviewer_login: 'bob', reviewer_is_bot: false, state: 'APPROVED' }),
    ]);
  });

  it('drops pending reviews that were never submitted', () => {
    expect(get(8).reviews).toEqual([]);
  });

  it('maps a deleted author to the ghost user', () => {
    expect(get(7).pullRequest).toMatchObject({
      author_id: 'ghost',
      author_login: 'ghost',
      author_is_bot: false,
    });
  });

  it('maps open PRs without merge or close times', () => {
    expect(get(5).pullRequest).toMatchObject({ state: 'open', merged_at: null, closed_at: null });
  });
});
