import { appendFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { fixtureRawRecords } from '../sources/github/__fixtures__/pull-requests.ts';
import { collectTeams } from '../teams/collect.ts';
import type { TeamMembership } from '../teams/source.ts';
import { processWorkspace } from './__fixtures__/workspace.ts';

// M10: facts carry the teams of their person at the fact's time, from the recorded snapshots.

async function workspace({ teams }: { teams: boolean }) {
  const ws = await processWorkspace();
  await ws.raw.append(fixtureRawRecords());
  if (teams) await appendFile(ws.options.configFile, 'teams:\n  from: file\n  file: teams.yaml\n');
  const record = (iso: string, memberships: TeamMembership[]) =>
    collectTeams({ from: 'file', read: async () => memberships }, ws.raw, {
      now: () => new Date(iso),
    });
  return { ...ws, record };
}

const teamsByPr = (facts: { item_key: string; teams?: string[] }[]) =>
  Object.fromEntries(facts.map((f) => [f.item_key.split('#')[1], f.teams]));

describe('teams on facts (spec 011)', () => {
  it('uses the membership in force at the fact time, the first one before any was recorded', async () => {
    const ws = await workspace({ teams: true });
    await ws.record('2026-11-04T00:00:00Z', [
      { team: 'Web', members: ['Alice'] },
      { team: 'Reviewers', members: ['bob'] },
    ]);
    await ws.record('2026-11-06T00:00:00Z', [
      { team: 'Api', members: ['alice'] },
      { team: 'Reviewers', members: ['bob'] },
    ]);
    const manifest = await ws.run();

    // pickup_time facts count at the first review: #1 11-01, #2 11-03, #3 11-05, #6 11-06, #7 11-08.
    expect(teamsByPr(await ws.facts())).toEqual({
      '1': ['Web'],
      '2': ['Web'],
      '3': ['Web'],
      '6': ['Api'],
      '7': [], // deleted author account: no person, no team
    });
    expect(manifest.teams).toEqual(['Api', 'Reviewers', 'Web']);
  });

  it('puts a person in every team they belong to', async () => {
    const ws = await workspace({ teams: true });
    await ws.record('2026-11-01T00:00:00Z', [
      { team: 'Web', members: ['alice'] },
      { team: 'Platform', members: ['alice'] },
    ]);
    await ws.run();
    expect(teamsByPr(await ws.facts())['1']).toEqual(['Platform', 'Web']);
  });

  it('leaves teams out without a team source, even when snapshots remain in raw', async () => {
    const ws = await workspace({ teams: false });
    await ws.record('2026-11-01T00:00:00Z', [{ team: 'Web', members: ['alice'] }]);
    const manifest = await ws.run();
    expect(manifest.teams).toBeUndefined();
    expect((await ws.facts())[0]).not.toHaveProperty('teams');
  });

  it('shows no teams until the first membership is recorded', async () => {
    const ws = await workspace({ teams: true });
    await writeFile(join(ws.root, 'teams.yaml'), 'Web: [alice]\n');
    const manifest = await ws.run();
    expect(manifest.teams).toBeUndefined();
  });
});
