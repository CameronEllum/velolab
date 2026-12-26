import { defineConfig } from 'vite';

// Relative base keeps the production build portable to GitHub Pages project sites,
// e.g. https://username.github.io/repository-name/
export default defineConfig({
  base: './',
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    // Three.js lives in its own lazy-loaded chunk (~600 kB raw, far less gzipped).
    chunkSizeWarningLimit: 800,
  },
  test: {
    include: ['tests/unit/**/*.test.js'],
    environment: 'node',
  },
});
