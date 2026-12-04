import { fileURLToPath } from 'node:url';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages serves the site under /<repo>/metrics/ — set at build time in CI.
  base: process.env.DASHBOARD_BASE ?? '/',
  plugins: [react(), tailwindcss()],
  // `@/` is src/: the import alias shadcn/ui components use (ADR-0018).
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  // The largest chunk is ECharts, lazy-loaded with the history panel (ADR-0013); not on first paint.
  build: { chunkSizeWarningLimit: 600 },
  test: {
    name: 'dashboard',
    environment: 'jsdom',
    env: { TZ: 'Europe/Belgrade' },
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
