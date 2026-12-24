import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

const r = (p: string) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@boardgame/shared': r('./packages/shared/src/index.ts'),
      '@boardgame/engine-core': r('./packages/engine-core/src/index.ts'),
      '@boardgame/gems-core': r('./packages/games/gems-core/src/index.ts'),
      '@boardgame/grid-core': r('./packages/games/grid-core/src/index.ts'),
      '@boardgame/habitat-core': r('./packages/games/habitat-core/src/index.ts'),
      '@boardgame/island-core': r('./packages/games/island-core/src/index.ts'),
      '@boardgame/gizmos-core': r('./packages/games/gizmos-core/src/index.ts'),
    },
  },
  test: {
    include: ['packages/**/test/**/*.test.ts', 'apps/server/test/**/*.test.ts', 'tools/test/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30000,
  },
});
