import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    name: 'web',
    root: import.meta.dirname,
    environment: 'jsdom',
    include: ['src/**/*.spec.{ts,tsx}', 'test/fixtures/**/*.spec.ts'],
    passWithNoTests: false,
    restoreMocks: true,
  },
});
