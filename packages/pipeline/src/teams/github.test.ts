import { describe, expect, it } from 'vitest';
import { githubTeams, TEAM_MEMBERS_QUERY, TEAMS_QUERY } from './github.ts';

type Call = { query: string; variables: Record<string, unknown> };
const page = (hasNextPage: boolean, endCursor: string | null = null) => ({
  hasNextPage,
  endCursor,
});
const members = (logins: string[], next: string | null = null) => ({
  pageInfo: page(next !== null, next),
  nodes: logins.map((login) => ({ login })),
});

/** A fake GraphQL client answering from a list of responses, recording the calls. */
function fake(responses: unknown[]) {
  const calls: Call[] = [];
  return {
    calls,
    client: {
      graphql: async <T>(query: string, variables: Record<string, unknown>) => {
        calls.push({ query, variables });
        return responses.shift() as T;
      },
    },
  };
}

const teamsPage = (nodes: unknown[], next: string | null = null) => ({
  organization: { teams: { pageInfo: page(next !== null, next), nodes } },
});

describe('githubTeams', () => {
  it('reads every team and pages through teams and large member lists', async () => {
    const { client, calls } = fake([
      teamsPage([{ name: 'Web', slug: 'web', members: members(['alice'], 'm1') }], 't1'),
      teamsPage([{ name: 'API', slug: 'api', members: members(['carol']) }]),
      { organization: { team: { members: members(['bob']) } } },
    ]);
    expect(await githubTeams(client, 'acme')).toEqual([
      { team: 'Web', members: ['alice', 'bob'] },
      { team: 'API', members: ['carol'] },
    ]);
    expect(calls.map((c) => [c.query === TEAMS_QUERY ? 'teams' : 'members', c.variables])).toEqual([
      ['teams', { org: 'acme', after: null }],
      ['teams', { org: 'acme', after: 't1' }],
      ['members', { org: 'acme', slug: 'web', after: 'm1' }],
    ]);
    expect(TEAM_MEMBERS_QUERY).toContain('team(slug: $slug)');
  });

  it('keeps only the named teams, by name or slug, and names the missing ones', async () => {
    const answer = () =>
      teamsPage([
        { name: 'Web', slug: 'web', members: members(['alice']) },
        { name: 'Platform team', slug: 'platform', members: members(['dan']) },
      ]);
    expect(await githubTeams(fake([answer()]).client, 'acme', ['platform'])).toEqual([
      { team: 'Platform team', members: ['dan'] },
    ]);
    await expect(githubTeams(fake([answer()]).client, 'acme', ['Web', 'ops'])).rejects.toThrow(
      /Teams not found in acme: ops/,
    );
  });

  it('fails when the token sees no teams, as GitHub answers outsiders', async () => {
    await expect(githubTeams(fake([teamsPage([])]).client, 'acme')).rejects.toThrow(
      /No teams readable in acme: the token must belong to an organization member/,
    );
    await expect(githubTeams(fake([{ organization: null }]).client, 'acme')).rejects.toThrow(
      /Organization acme not found/,
    );
  });
});
