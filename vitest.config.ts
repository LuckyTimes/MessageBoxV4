import { defineConfig } from 'vitest/config';
// Keep the subprocess suite in the root TypeScript project without executing it during discovery.
import type {} from './docker/providers/runtime-controller.spec.js';

export default defineConfig({
  test: {
    passWithNoTests: false,
    projects: [
      'apps/api/vitest.config.ts',
      'apps/web/vitest.config.ts',
      {
        test: {
          name: 'provider-controller',
          environment: 'node',
          include: ['docker/providers/runtime-controller.spec.ts'],
        },
      },
      {
        test: {
          name: 'contracts',
          environment: 'node',
          include: ['packages/contracts/src/messagebox/**/*.spec.ts'],
        },
      },
    ],
  },
});
