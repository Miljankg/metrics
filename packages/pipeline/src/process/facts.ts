import type { DuckDBConnection } from '@duckdb/node-api';
import { type Fact, factSchema, type MetricDefinition } from '@metrics/core';

/**
 * Runs a definition's fact SQL over the model and returns validated facts sorted by time. With
 * `teams`, each fact also gets the teams its person (`actor_id`) belonged to at `ts` (M10).
 */
export async function computeFacts(
  connection: DuckDBConnection,
  definition: MetricDefinition,
  options: { teams?: boolean } = {},
): Promise<Fact[]> {
  const teams = options.teams === true;
  const teamsColumn = teams
    ? `, coalesce((
        select list_sort(list_distinct(list(m.team)))
        from person p join team_member m on m.login = p.login
        where p.actor_id = fact.actor_id
          and (m.valid_from is null or m.valid_from <= fact.ts)
          and (m.valid_to is null or fact.ts < m.valid_to)
      ), []::VARCHAR[]) as teams`
    : '';
  const sql = `
    select item_key, epoch_ms(ts) as ts_ms, value::DOUBLE as value, repo, labels, actor_id${teamsColumn}
    from (${definition.fact}) as fact
    order by ts_ms, item_key`;
  let rows: Record<string, unknown>[];
  try {
    rows = (await connection.runAndReadAll(sql)).getRowObjectsJson() as Record<string, unknown>[];
  } catch (error) {
    throw new Error(`Metric "${definition.id}": fact query failed: ${(error as Error).message}`);
  }
  return rows.map((row, i) => {
    const candidate = {
      item_key: row.item_key,
      ts: new Date(Number(row.ts_ms)).toISOString(),
      value: row.value,
      repo: row.repo,
      labels: row.labels ?? [],
      actor_id: row.actor_id,
      ...(teams ? { teams: row.teams ?? [] } : {}),
    };
    const result = factSchema.safeParse(candidate);
    if (!result.success) {
      const issue = result.error.issues[0];
      throw new Error(
        `Metric "${definition.id}": fact row ${i} invalid at ${issue?.path.join('.')}: ${issue?.message}`,
      );
    }
    return result.data;
  });
}
