// Vite settings for the dev server, the production build, and Vitest.
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

// The end-to-end tests run their own API on another port (see playwright.config.ts).
const apiTarget = process.env.API_PROXY_TARGET ?? 'http://localhost:4000';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // In development, the browser talks only to Vite (localhost:5173), and Vite forwards
    // /api and /health to the Express API. To the browser, the frontend and API share
    // one origin, so the login cookie just works and no CORS is involved. Production
    // does the same with CloudFront routing /api/* to the backend (M19).
    proxy: {
      '/api': apiTarget,
      '/health': apiTarget,
    },
  },
  // `vite preview` (serves the production build, used by the e2e tests) forwards the same way.
  preview: {
    proxy: {
      '/api': apiTarget,
      '/health': apiTarget,
    },
  },
  test: {
    // A simulated browser (DOM) for component tests.
    environment: 'jsdom',
    setupFiles: ['src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
