import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // GitHub Pages serves the site under /<repo>/metrics/ — set at build time in CI.
  base: process.env.DASHBOARD_BASE ?? '/',
  plugins: [react(), tailwindcss()],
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
