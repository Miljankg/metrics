import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { CATALOG_DIR, loadCatalog, REPO_ROOT } from '../config.ts';
import { METRIC_REFERENCE_FILE, renderMetricReference } from './metric-reference.ts';

describe('metric reference', () => {
  it('is up to date with the catalog (run `pnpm metrics docs` to regenerate)', async () => {
    const committed = await readFile(join(REPO_ROOT, METRIC_REFERENCE_FILE), 'utf8');
    expect(committed).toBe(renderMetricReference(await loadCatalog(CATALOG_DIR)));
  });

  it('lists every catalog metric with its tiers', async () => {
    const page = renderMetricReference(await loadCatalog(CATALOG_DIR));
    expect(page).toContain('| [Pickup time](#pickup-time) | `pickup_time` | LinearB |');
    expect(page).toContain('| Needs improvement | 16 h or more |');
    expect(page).toContain('**Tiers:** none');
  });
});
