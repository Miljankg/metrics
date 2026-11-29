import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { type DuckDBConnection, DuckDBInstance } from '@duckdb/node-api';
import type { PullRequestRow, ReviewRow } from '../sources/github/map.ts';

// The generic model as in-memory DuckDB tables, rebuilt from raw on every run (constitution IV).
// Column types are explicit so a mapper bug fails here instead of producing odd facts later.

const TABLES = {
  pull_request: {
    key: 'VARCHAR',
    source: 'VARCHAR',
    source_id: 'VARCHAR',
    repo: 'VARCHAR',
    number: 'INTEGER',
    state: 'VARCHAR',
    is_draft: 'BOOLEAN',
    author_id: 'VARCHAR',
    author_login: 'VARCHAR',
    author_is_bot: 'BOOLEAN',
    labels: 'VARCHAR[]',
    created_at: 'TIMESTAMPTZ',
    ready_for_review_at: 'TIMESTAMPTZ',
    merged_at: 'TIMESTAMPTZ',
    closed_at: 'TIMESTAMPTZ',
    updated_at: 'TIMESTAMPTZ',
  },
  review: {
    key: 'VARCHAR',
    pull_request_key: 'VARCHAR',
    reviewer_id: 'VARCHAR',
    reviewer_login: 'VARCHAR',
    reviewer_is_bot: 'BOOLEAN',
    state: 'VARCHAR',
    submitted_at: 'TIMESTAMPTZ',
  },
} as const;

export interface ModelRows {
  pull_request: PullRequestRow[];
  review: ReviewRow[];
}

export async function createModel(rows: ModelRows): Promise<DuckDBConnection> {
  const instance = await DuckDBInstance.create(':memory:');
  const connection = await instance.connect();
  await connection.run(`SET TimeZone = 'UTC'`);
  const dir = await mkdtemp(join(tmpdir(), 'metrics-model-'));
  try {
    for (const [table, columns] of Object.entries(TABLES)) {
      const file = join(dir, `${table}.ndjson`);
      const data = rows[table as keyof ModelRows].map((row) => JSON.stringify(row)).join('\n');
      await writeFile(file, data);
      const columnSpec = Object.entries(columns)
        .map(([name, type]) => `'${name}': '${type}'`)
        .join(', ');
      const path = file.replaceAll('\\', '/');
      await connection.run(
        `CREATE TABLE ${table} AS SELECT * FROM read_json('${path}', format = 'newline_delimited', columns = {${columnSpec}})`,
      );
    }
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
  return connection;
}
