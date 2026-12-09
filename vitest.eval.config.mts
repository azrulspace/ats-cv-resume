import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Live evaluations (network, real provider). Never part of `npm test` or CI.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      'server-only': fileURLToPath(new URL('./tests/unit/stubs/empty.ts', import.meta.url)),
    },
  },
  test: { include: ['tests/eval/**/*.eval.test.ts'], environment: 'node' },
});
