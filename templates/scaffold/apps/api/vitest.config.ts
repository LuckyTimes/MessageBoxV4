import { defineProject } from 'vitest/config';

// Unit tests instantiate classes with `new` (no Nest TestingModule), so no decorator transform is needed.
// If a test must load decorated classes and fails on metadata, add `unplugin-swc` via an ADR.
export default defineProject({
  test: {
    name: 'api',
    environment: 'node',
    include: ['src/**/*.spec.ts'],
  },
});
