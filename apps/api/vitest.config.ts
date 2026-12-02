import { defineConfig } from 'vitest/config';
import ts from 'typescript';

const integrationAcceptanceSpec = 'test/acceptance/integration-acceptance.spec.ts';

export default defineConfig({
  plugins: [
    {
      name: 'mb4-calls-legacy-decorators',
      enforce: 'pre',
      transform(code, id) {
        if (
          !id.endsWith('.ts') ||
          !(
            id.includes('/src/modules/calls/') || id.endsWith('/test/fixtures/call-control-http.ts')
          )
        )
          return;
        return {
          code: ts.transpileModule(code, {
            fileName: id,
            compilerOptions: {
              target: ts.ScriptTarget.ES2024,
              module: ts.ModuleKind.ESNext,
              experimentalDecorators: true,
              emitDecoratorMetadata: true,
              verbatimModuleSyntax: true,
            },
          }).outputText,
          map: null,
        };
      },
    },
  ],
  resolve: {
    alias: [
      { find: /^#platform\/(.+)$/, replacement: import.meta.dirname + '/src/platform/$1.ts' },
      { find: /^#shared\/(.+)$/, replacement: import.meta.dirname + '/src/shared/$1.ts' },
      {
        find: /^#modules\/([^/]+)$/,
        replacement: import.meta.dirname + '/src/modules/$1/index.ts',
      },
      {
        find: /^@app\/contracts$/,
        replacement: import.meta.dirname + '/../../packages/contracts/src/index.ts',
      },
    ],
  },
  test: {
    name: 'api',
    root: import.meta.dirname,
    environment: 'node',
    include: [
      'src/**/*.spec.ts',
      'test/fixtures/**/*.spec.ts',
      'test/integration/**/*.spec.ts',
      'test/acceptance/tenant-isolation.spec.ts',
      'test/acceptance/domain-regressions.spec.ts',
      ...(process.env['F'] === `apps/api/${integrationAcceptanceSpec}`
        ? [integrationAcceptanceSpec]
        : []),
    ],
    passWithNoTests: false,
    restoreMocks: true,
  },
});
