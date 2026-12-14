import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { resolve } from 'node:path';

// GitHub Pages serves the site from /<repo>/. The deploy workflow sets BASE_PATH.
const base = process.env.BASE_PATH ?? '/flare/';

export default defineConfig({
  base,
  plugins: [react()],
  // the game, and the studio at <base>studio/ (re-roll images, edit script lines)
  build: { rollupOptions: { input: { main: resolve('index.html'), studio: resolve('studio/index.html') } } },
  test: { environment: 'node' },
});
