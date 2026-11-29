import { appendFile, mkdir, readdir, readFile, rename, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

/** One fetched API object, stored as-is with an envelope (data-model.md "Raw record"). */
export interface RawRecord<T = unknown> {
  source: string;
  stream: string;
  id: string;
  fetchedAt: string;
  schemaVersion: number;
  payload: T;
}

/**
 * Append-only raw storage: `raw/<source>/<stream>/YYYY/MM/DD.ndjson` by UTC fetch date, plus small
 * JSON state files (watermarks) under `state/`. Raw files are only ever appended to (constitution IV).
 */
export class RawStore {
  private readonly root: string;
  /** Appends run one at a time so concurrent collectors never interleave lines in a file. */
  private writes: Promise<void> = Promise.resolve();

  constructor(root: string) {
    this.root = root;
  }

  append(records: readonly RawRecord[]): Promise<void> {
    const next = this.writes.then(() => this.appendNow(records));
    this.writes = next.catch(() => undefined);
    return next;
  }

  private async appendNow(records: readonly RawRecord[]): Promise<void> {
    const byFile = new Map<string, string[]>();
    for (const record of records) {
      const [date] = record.fetchedAt.split('T');
      const [y, m, d] = (date ?? '').split('-');
      const file = join(
        this.root,
        'raw',
        record.source,
        record.stream,
        y ?? '',
        m ?? '',
        `${d}.ndjson`,
      );
      byFile.set(file, [...(byFile.get(file) ?? []), JSON.stringify(record)]);
    }
    for (const [file, lines] of byFile) {
      await mkdir(dirname(file), { recursive: true });
      await appendFile(file, `${lines.join('\n')}\n`);
    }
  }

  /** All records of a stream, keeping the latest `fetchedAt` per id (later lines win ties). */
  /** UTC day of the oldest raw partition of a stream (`YYYY/MM/DD.ndjson`), or null when empty. */
  async firstPartitionDay(source: string, stream: string): Promise<Date | null> {
    const dir = join(this.root, 'raw', source, stream);
    const files = await readdir(dir, { recursive: true }).catch(() => []);
    const first = files
      .map((f) => f.replaceAll('\\', '/'))
      .filter((f) => /^\d{4}\/\d{2}\/\d{2}\.ndjson$/.test(f))
      .sort()[0];
    return first ? new Date(`${first.slice(0, 10).replaceAll('/', '-')}T00:00:00Z`) : null;
  }

  async readLatest<T = unknown>(source: string, stream: string): Promise<RawRecord<T>[]> {
    const dir = join(this.root, 'raw', source, stream);
    let files: string[];
    try {
      files = (await readdir(dir, { recursive: true })).filter((f) => f.endsWith('.ndjson')).sort();
    } catch {
      return [];
    }
    const latest = new Map<string, RawRecord<T>>();
    for (const file of files) {
      for (const line of (await readFile(join(dir, file), 'utf8')).split('\n')) {
        if (!line.trim()) continue;
        const record = JSON.parse(line) as RawRecord<T>;
        const current = latest.get(record.id);
        if (!current || record.fetchedAt >= current.fetchedAt) latest.set(record.id, record);
      }
    }
    return [...latest.values()];
  }

  async readState<T>(source: string, stream: string, key: string): Promise<T | null> {
    try {
      return JSON.parse(await readFile(this.statePath(source, stream, key), 'utf8')) as T;
    } catch {
      return null;
    }
  }

  async writeState(source: string, stream: string, key: string, value: unknown): Promise<void> {
    const file = this.statePath(source, stream, key);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(`${file}.tmp`, `${JSON.stringify(value, null, 2)}\n`);
    await rename(`${file}.tmp`, file);
  }

  private statePath(source: string, stream: string, key: string): string {
    return join(this.root, 'state', source, stream, `${key}.json`);
  }
}
