import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, '../..');

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@boardgame/shared': path.join(repoRoot, 'packages/shared/src/index.ts'),
      '@boardgame/engine-core': path.join(repoRoot, 'packages/engine-core/src/index.ts'),
      '@boardgame/gems-core/data': path.join(repoRoot, 'packages/games/gems-core/src/data.ts'),
      '@boardgame/gems-core': path.join(repoRoot, 'packages/games/gems-core/src/index.ts'),
      '@boardgame/grid-core': path.join(repoRoot, 'packages/games/grid-core/src/index.ts'),
      '@boardgame/habitat-core': path.join(repoRoot, 'packages/games/habitat-core/src/index.ts'),
      '@boardgame/island-core': path.join(repoRoot, 'packages/games/island-core/src/index.ts'),
    },
  },
  server: {
    port: 5173,
    proxy: {
      '/api': { target: 'http://localhost:8787', changeOrigin: true },
      '/themes': { target: 'http://localhost:8787', changeOrigin: true },
      '/ws': { target: 'ws://localhost:8787', ws: true },
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
  },
});
