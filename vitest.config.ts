import { defineConfig } from 'vitest/config';

// One test run for the whole monorepo; each package/app is a Vitest project.
export default defineConfig({
  test: {
    projects: ['packages/*', 'apps/dashboard'],
  },
});
