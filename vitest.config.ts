import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    passWithNoTests: false,
    projects: [
      'apps/api/vitest.config.ts',
      'apps/web/vitest.config.ts',
      {
        test: {
          name: 'contracts',
          environment: 'node',
          include: ['packages/contracts/src/messagebox/**/*.spec.ts'],
          passWithNoTests: false,
        },
      },
    ],
  },
});
