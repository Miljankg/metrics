import { mkdtemp, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { RawStore } from '../raw-store.ts';
import { collectTeams, normalizeTeams, readSnapshots } from './collect.ts';
import { fileTeamSource, type TeamMembership, type TeamSource } from './source.ts';

const tempDir = () => mkdtemp(join(tmpdir(), 'metrics-teams-'));
const fixed = (teams: TeamMembership[]): TeamSource => ({ from: 'file', read: async () => teams });
const at = (iso: string) => () => new Date(iso);

describe('normalizeTeams', () => {
  it('sorts teams and members and drops logins repeated in another case', () => {
    expect(
      normalizeTeams([
        { team: 'Web', members: ['bob', 'Alice', 'alice'] },
        { team: 'Api', members: ['carol'] },
      ]),
    ).toEqual([
      { team: 'Api', members: ['carol'] },
      { team: 'Web', members: ['Alice', 'bob'] },
    ]);
  });
});

describe('collectTeams', () => {
  it('records the membership, then only when it changes', async () => {
    const store = new RawStore(await tempDir());
    const web = [{ team: 'Web', members: ['alice', 'bob'] }];
    expect(await collectTeams(fixed(web), store, { now: at('2026-11-01T05:00:00Z') })).toEqual({
      teams: 1,
      members: 2,
      recorded: true,
    });
    const same = [{ team: 'Web', members: ['Bob', 'alice'] }].map((t) => ({
      ...t,
      members: ['bob', 'alice'],
    }));
    expect(
      (await collectTeams(fixed(same), store, { now: at('2026-11-01T17:00:00Z') })).recorded,
    ).toBe(false);
    const moved = [
      { team: 'Web', members: ['alice'] },
      { team: 'Api', members: ['bob'] },
    ];
    expect(
      (await collectTeams(fixed(moved), store, { now: at('2026-11-08T05:00:00Z') })).recorded,
    ).toBe(true);

    const snapshots = await readSnapshots(store);
    expect(snapshots.map((s) => s.fetchedAt)).toEqual([
      '2026-11-01T05:00:00.000Z',
      '2026-11-08T05:00:00.000Z',
    ]);
    expect(snapshots[1]?.payload).toEqual({
      from: 'file',
      teams: [
        { team: 'Api', members: ['bob'] },
        { team: 'Web', members: ['alice'] },
      ],
    });
  });

  it('reads a team file', async () => {
    const dir = await tempDir();
    const file = join(dir, 'teams.yaml');
    await writeFile(file, 'Web: [alice, bob]\nApi: [carol]\n');
    expect(await fileTeamSource(file).read()).toEqual([
      { team: 'Web', members: ['alice', 'bob'] },
      { team: 'Api', members: ['carol'] },
    ]);
  });
});
