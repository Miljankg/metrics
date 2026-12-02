import { loadTeamFile, type TeamsConfig } from '../config.ts';
import type { GithubClient } from '../sources/github/client.ts';
import { githubTeams } from './github.ts';

// Team sources (M10, ADR-0017): where team membership comes from is a strategy chosen in the
// installation config. Every source returns the same shape; collection, the model and the dashboard
// never know which one ran. A new source (Jira, an identity provider) implements TeamSource and adds
// a `from` value to the config schema.

/** One team and its members' GitHub logins. */
export interface TeamMembership {
  team: string;
  members: string[];
}

export interface TeamSource {
  /** The config's `from` value, recorded with each snapshot. */
  readonly from: TeamsConfig['from'];
  read(): Promise<TeamMembership[]>;
}

/** `from: file` — a YAML map of team name → logins. */
export function fileTeamSource(file: string): TeamSource {
  return {
    from: 'file',
    async read() {
      const teams = await loadTeamFile(file);
      return Object.entries(teams).map(([team, members]) => ({ team, members }));
    },
  };
}

/** `from: github` — the organization's teams, read with a token of an organization member. */
export function githubTeamSource(
  client: Pick<GithubClient, 'graphql'>,
  org: string,
  only?: readonly string[],
): TeamSource {
  return { from: 'github', read: () => githubTeams(client, org, only) };
}

export interface TeamSourceDeps {
  /** Needed by the `github` source only. */
  github?: () => Pick<GithubClient, 'graphql'>;
}

export function createTeamSource(config: TeamsConfig, deps: TeamSourceDeps): TeamSource {
  switch (config.from) {
    case 'file':
      return fileTeamSource(config.file);
    case 'github': {
      if (!deps.github) throw new Error('The github team source needs a GitHub token');
      return githubTeamSource(deps.github(), config.org, config.only);
    }
  }
}
