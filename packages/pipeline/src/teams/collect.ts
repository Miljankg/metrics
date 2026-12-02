import type { RawRecord, RawStore } from '../raw-store.ts';
import type { TeamMembership, TeamSource } from './source.ts';

// Membership snapshots (M10, FR-003): each collection reads the team source and appends the whole
// membership as one raw record when it differs from the last recorded one. The model turns the
// snapshots into membership periods, so a person who moves teams keeps their history.

export const TEAMS_SOURCE = 'teams';
export const MEMBERSHIPS_STREAM = 'memberships';
export const TEAMS_SCHEMA_VERSION = 1;

export interface MembershipSnapshot {
  from: string;
  teams: TeamMembership[];
}

/** Teams by name, members by login (case-insensitive, first spelling kept), without duplicates. */
export function normalizeTeams(teams: readonly TeamMembership[]): TeamMembership[] {
  const byName = new Map<string, Map<string, string>>();
  for (const { team, members } of teams) {
    const logins = byName.get(team) ?? new Map<string, string>();
    for (const login of members) {
      if (!logins.has(login.toLowerCase())) logins.set(login.toLowerCase(), login);
    }
    byName.set(team, logins);
  }
  return [...byName]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([team, logins]) => ({
      team,
      members: [...logins].sort(([a], [b]) => a.localeCompare(b)).map(([, login]) => login),
    }));
}

/** Every recorded snapshot, oldest first. */
export async function readSnapshots(store: RawStore): Promise<RawRecord<MembershipSnapshot>[]> {
  const records = await store.readLatest<MembershipSnapshot>(TEAMS_SOURCE, MEMBERSHIPS_STREAM);
  return records.sort((a, b) => a.fetchedAt.localeCompare(b.fetchedAt));
}

export interface CollectTeamsResult {
  teams: number;
  members: number;
  recorded: boolean;
}

export async function collectTeams(
  source: TeamSource,
  store: RawStore,
  options: { now?: () => Date; log?: (line: string) => void } = {},
): Promise<CollectTeamsResult> {
  const teams = normalizeTeams(await source.read());
  const last = (await readSnapshots(store)).at(-1);
  const changed = !last || JSON.stringify(last.payload.teams) !== JSON.stringify(teams);
  if (changed) {
    const fetchedAt = (options.now?.() ?? new Date()).toISOString();
    await store.append([
      {
        source: TEAMS_SOURCE,
        stream: MEMBERSHIPS_STREAM,
        id: fetchedAt,
        fetchedAt,
        schemaVersion: TEAMS_SCHEMA_VERSION,
        payload: { from: source.from, teams } satisfies MembershipSnapshot,
      },
    ]);
  }
  const members = new Set(teams.flatMap((t) => t.members.map((m) => m.toLowerCase()))).size;
  options.log?.(
    `teams (${source.from}): ${teams.length} teams, ${members} people, ${changed ? 'membership recorded' : 'unchanged'}`,
  );
  return { teams: teams.length, members, recorded: changed };
}

/** A model `team_member` row: a person's membership of a team over a period (UTC, end excluded). */
export interface TeamMemberRow {
  team: string;
  /** Lower-case GitHub login. */
  login: string;
  /** Null for the first snapshot: it also stands for the time before membership was recorded. */
  valid_from: string | null;
  /** Null while the membership is current. */
  valid_to: string | null;
}

/**
 * Snapshots (oldest first) → membership periods. Each snapshot holds from its fetch time until the
 * next one; the first one also covers everything before it (spec 011, User Story 3).
 */
export function membershipPeriods(
  snapshots: readonly RawRecord<MembershipSnapshot>[],
): TeamMemberRow[] {
  return snapshots.flatMap((snapshot, i) => {
    const validFrom = i === 0 ? null : snapshot.fetchedAt;
    const validTo = snapshots[i + 1]?.fetchedAt ?? null;
    return snapshot.payload.teams.flatMap(({ team, members }) =>
      members.map((login) => ({
        team,
        login: login.toLowerCase(),
        valid_from: validFrom,
        valid_to: validTo,
      })),
    );
  });
}
