import { defineConfig } from 'vitest/config';

// One test run for the whole monorepo; each package/app is a Vitest project, plus `repo`: the guard
// tests in scripts/guards/ that check repository-wide rules (ADR-0026).
export default defineConfig({
  test: {
    projects: [
      'packages/*',
      'apps/dashboard',
      {
        test: {
          name: 'repo',
          include: ['scripts/**/*.test.ts', '.claude/hooks/*.test.mjs'],
          environment: 'node',
        },
      },
    ],
  },
});
