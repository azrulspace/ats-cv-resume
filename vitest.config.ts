import { defineConfig } from 'vitest/config';
import { fileURLToPath } from 'node:url';

// Unit and component tests. Never needs a database or network:
// Supabase is replaced with test doubles inside each test.
export default defineConfig({
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Server-only modules are tested directly in Node.
      'server-only': fileURLToPath(new URL('./tests/unit/stubs/empty.ts', import.meta.url)),
    },
  },
  test: {
    include: ['tests/unit/**/*.test.{ts,tsx}'],
    environment: 'node',
    restoreMocks: true,
  },
});
