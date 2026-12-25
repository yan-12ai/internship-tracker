import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    env: { NODE_ENV: 'test' },
    // The test files share one database, so they run one after another.
    fileParallelism: false,
    hookTimeout: 120000,
  },
});
