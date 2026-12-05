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
      // Not in schema-version 1 records:
      title: null,
      base_ref: null,
      head_ref: null,
      head_owner: null,
      base_is_default: null,
      first_commit_at: null,
      commit_count: null,
      additions: null,
      deletions: null,
      changed_files: null,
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
        comments_count: 0,
        has_body: false,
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

  it('maps schema-version 2 fields: size, first commit, base branch, conversation comments', () => {
    const [base] = fixtureRawRecords();
    if (!base) throw new Error('fixture missing');
    const { pullRequest, reviews, comments } = mapPullRequest({
      ...base,
      schemaVersion: 2,
      payload: {
        ...base.payload,
        title: 'Fix the thing',
        baseRefName: 'main',
        defaultBranch: 'main',
        additions: 30,
        deletions: 12,
        changedFiles: 3,
        commits: {
          totalCount: 4,
          nodes: [
            {
              commit: {
                authoredDate: '2026-10-30T08:00:00Z',
                committedDate: '2026-10-31T08:00:00Z',
              },
            },
          ],
        },
        headRefName: 'fix/thing',
        headRepositoryOwner: { login: 'carol' },
        comments: {
          totalCount: 1,
          nodes: [
            {
              id: 'IC_1',
              createdAt: '2026-11-01T11:00:00Z',
              author: { __typename: 'User', login: 'carol', id: 'U_carol' },
            },
          ],
        },
        reviews: {
          nodes: [
            {
              id: 'PRR_x',
              state: 'COMMENTED',
              submittedAt: '2026-11-01T12:00:00Z',
              body: 'Looks good, one nit.',
              comments: { totalCount: 3 },
              author: { __typename: 'User', login: 'bob', id: 'U_bob' },
            },
          ],
        },
      },
    });
    expect(pullRequest).toMatchObject({
      title: 'Fix the thing',
      base_ref: 'main',
      head_ref: 'fix/thing',
      head_owner: 'carol',
      base_is_default: true,
      first_commit_at: '2026-10-30T08:00:00Z',
      commit_count: 4,
      additions: 30,
      deletions: 12,
      changed_files: 3,
    });
    expect(reviews[0]).toMatchObject({ comments_count: 3, has_body: true });
    expect(comments).toEqual([
      {
        key: 'github:IC_1',
        pull_request_key: 'github:acme/web#1',
        author_id: 'U_carol',
        author_login: 'carol',
        author_is_bot: false,
        created_at: '2026-11-01T11:00:00Z',
      },
    ]);
  });
});
