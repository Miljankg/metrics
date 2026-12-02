import type { GithubClient } from '../sources/github/client.ts';
import type { TeamMembership } from './source.ts';

// An organization's teams and their members (including members of child teams), paged 100 at a
// time. GitHub shows teams only to organization members: for anyone else it answers with no teams
// rather than an error, so an empty answer is an error here.

interface PageInfo {
  hasNextPage: boolean;
  endCursor: string | null;
}
interface Members {
  pageInfo: PageInfo;
  nodes: { login: string }[];
}
interface TeamNode {
  name: string;
  slug: string;
  members: Members;
}

export const TEAMS_QUERY = `
query ($org: String!, $after: String) {
  organization(login: $org) {
    teams(first: 100, after: $after, orderBy: { field: NAME, direction: ASC }) {
      pageInfo { hasNextPage endCursor }
      nodes { name slug members(first: 100) { pageInfo { hasNextPage endCursor } nodes { login } } }
    }
  }
}`;

export const TEAM_MEMBERS_QUERY = `
query ($org: String!, $slug: String!, $after: String) {
  organization(login: $org) {
    team(slug: $slug) {
      members(first: 100, after: $after) { pageInfo { hasNextPage endCursor } nodes { login } }
    }
  }
}`;

type Client = Pick<GithubClient, 'graphql'>;

const NO_ACCESS =
  'the token must belong to an organization member and have read:org (or be a GitHub App with ' +
  'organization Members: read)';

export async function githubTeams(
  client: Client,
  org: string,
  only?: readonly string[],
): Promise<TeamMembership[]> {
  const subject = `organization ${org}`;
  const teams: TeamNode[] = [];
  let after: string | null = null;
  do {
    const data: { organization: { teams: { pageInfo: PageInfo; nodes: TeamNode[] } } | null } =
      await client.graphql(TEAMS_QUERY, { org, after }, subject);
    if (!data.organization) throw new Error(`Organization ${org} not found`);
    teams.push(...data.organization.teams.nodes);
    const { pageInfo } = data.organization.teams;
    after = pageInfo.hasNextPage ? pageInfo.endCursor : null;
  } while (after);
  if (teams.length === 0) throw new Error(`No teams readable in ${org}: ${NO_ACCESS}`);

  const wanted = only && new Set(only);
  const chosen = wanted ? teams.filter((t) => wanted.has(t.name) || wanted.has(t.slug)) : teams;
  const missing = only?.filter((w) => !teams.some((t) => t.name === w || t.slug === w)) ?? [];
  if (missing.length > 0) {
    throw new Error(
      `Teams not found in ${org}: ${missing.join(', ')} (or not visible: ${NO_ACCESS})`,
    );
  }

  const result: TeamMembership[] = [];
  for (const team of chosen) {
    const logins = team.members.nodes.map((m) => m.login);
    let page = team.members.pageInfo;
    while (page.hasNextPage) {
      const data: { organization: { team: { members: Members } | null } | null } =
        await client.graphql(
          TEAM_MEMBERS_QUERY,
          { org, slug: team.slug, after: page.endCursor },
          subject,
        );
      const members = data.organization?.team?.members;
      if (!members) throw new Error(`Team ${team.slug} disappeared from ${org} while reading it`);
      logins.push(...members.nodes.map((m) => m.login));
      page = members.pageInfo;
    }
    result.push({ team: team.name, members: logins });
  }
  return result;
}
