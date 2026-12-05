import type { DuckDBConnection } from '@duckdb/node-api';
import { type Fact, factSchema, type ItemParts, type MetricDefinition } from '@metrics/core';

/** Facts of a definition, with each fact's value of the `split.by` column when it has one. */
export interface ComputedFacts {
  facts: Fact[];
  /** Per fact (same order), its split value; absent without `split`. */
  splitValues?: string[];
}

async function rowsOf(
  connection: DuckDBConnection,
  sql: string,
  what: string,
): Promise<Record<string, unknown>[]> {
  try {
    return (await connection.runAndReadAll(sql)).getRowObjectsJson() as Record<string, unknown>[];
  } catch (error) {
    throw new Error(`${what} failed: ${(error as Error).message}`);
  }
}

/** The column names a query returns. */
async function columnsOf(connection: DuckDBConnection, sql: string, what: string) {
  const rows = await rowsOf(connection, `describe (${sql})`, what);
  return new Set(rows.map((r) => String(r.column_name)));
}

/**
 * Runs a definition's fact SQL over the model and returns validated facts sorted by time. With
 * `teams`, each fact also gets the teams its person (`actor_id`) belonged to at `ts` (M10). An
 * optional `url` column links each item; with `split`, each fact's split value comes along (M9).
 */
export async function computeFacts(
  connection: DuckDBConnection,
  definition: MetricDefinition,
  options: { teams?: boolean } = {},
): Promise<ComputedFacts> {
  const what = `Metric "${definition.id}": fact query`;
  const teams = options.teams === true;
  const columns = await columnsOf(connection, definition.fact, what);
  const split = definition.split?.by;
  if (split && !columns.has(split)) {
    throw new Error(`${what} has no column "${split}" to split by`);
  }
  const teamsColumn = teams
    ? `, coalesce((
        select list_sort(list_distinct(list(m.team)))
        from person p join team_member m on m.login = p.login
        where p.actor_id = fact.actor_id
          and (m.valid_from is null or m.valid_from <= fact.ts)
          and (m.valid_to is null or fact.ts < m.valid_to)
      ), []::VARCHAR[]) as teams`
    : '';
  const urlColumn = columns.has('url') ? ', url' : '';
  const splitColumn = split ? `, "${split}"::VARCHAR as split_value` : '';
  const sql = `
    select item_key, epoch_ms(ts) as ts_ms, value::DOUBLE as value, repo, labels, actor_id${teamsColumn}${urlColumn}${splitColumn}
    from (${definition.fact}) as fact
    order by ts_ms, item_key`;
  const rows = await rowsOf(connection, sql, what);
  const facts = rows.map((row, i) => {
    const candidate = {
      item_key: row.item_key,
      ts: new Date(Number(row.ts_ms)).toISOString(),
      value: row.value,
      repo: row.repo,
      labels: row.labels ?? [],
      actor_id: row.actor_id,
      ...(teams ? { teams: row.teams ?? [] } : {}),
      ...(row.url ? { url: row.url } : {}),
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
  return split ? { facts, splitValues: rows.map((r) => String(r.split_value ?? '')) } : { facts };
}

/** The tiles of a split definition, in order: its `values` query, else the facts' values sorted. */
export async function splitValuesOf(
  connection: DuckDBConnection,
  definition: MetricDefinition,
  fromFacts: readonly string[],
): Promise<string[]> {
  const query = definition.split?.values;
  if (!query) return [...new Set(fromFacts)].sort();
  const rows = await rowsOf(connection, query, `Metric "${definition.id}": split values query`);
  return [...new Set(rows.map((r) => String(r.value)))];
}

/**
 * The timed parts of each item of a definition with a breakdown (M9), keyed by item. Times become
 * whole seconds from the item's earliest queue time; parts that have not ended are left out.
 */
export async function computeParts(
  connection: DuckDBConnection,
  definition: MetricDefinition,
): Promise<Map<string, ItemParts>> {
  const breakdown = definition.breakdown;
  if (!breakdown) return new Map();
  const what = `Metric "${definition.id}": parts query`;
  const columns = await columnsOf(connection, breakdown.parts, what);
  const lane = columns.has('lane') ? 'lane::VARCHAR' : 'null::VARCHAR';
  const rows = await rowsOf(
    connection,
    `select item_key, part::VARCHAR as part, ${lane} as lane,
            epoch_ms(coalesce(queued_at, started_at)) as q, epoch_ms(started_at) as s,
            epoch_ms(ended_at) as e
     from (${breakdown.parts}) as parts
     where started_at is not null and ended_at is not null
     order by item_key, q, s, part`,
    what,
  );
  const byItem = new Map<string, ItemParts>();
  const starts = new Map<string, number>();
  for (const row of rows) {
    const key = String(row.item_key);
    const queued = Number(row.q);
    if (!starts.has(key) || queued < (starts.get(key) as number)) starts.set(key, queued);
  }
  for (const row of rows) {
    const key = String(row.item_key);
    const start = starts.get(key) as number;
    const sec = (ms: unknown) => Math.round((Number(ms) - start) / 1000);
    const started = sec(row.s);
    const item = byItem.get(key) ?? {
      item_key: key,
      start: new Date(start).toISOString(),
      parts: [],
    };
    item.parts.push({
      name: String(row.part),
      ...(row.lane === null || row.lane === undefined ? {} : { lane: String(row.lane) }),
      queued: Math.min(sec(row.q), started),
      started,
      ended: Math.max(sec(row.e), started),
    });
    byItem.set(key, item);
  }
  return byItem;
}
