import { realpathSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';
import ts from 'typescript';

const defaultAcceptanceSpecs = [
  'test/acceptance/tenant-isolation.spec.ts',
  'test/acceptance/domain-regressions.spec.ts',
];
const acceptanceSpecs = [
  ...defaultAcceptanceSpecs,
  'test/acceptance/integration-acceptance.spec.ts',
  'test/acceptance/advanced-regressions.spec.ts',
  'test/acceptance/nfr-acceptance.spec.ts',
  'test/acceptance/migration-rehearsal.spec.ts',
  'test/acceptance/rollback-rehearsal.spec.ts',
  'test/acceptance/security-review.spec.ts',
  'test/acceptance/final-parity.spec.ts',
];

function apiSpecs(): string[] {
  const file = process.env['F'];
  if (!file?.startsWith('apps/api/test/acceptance/'))
    return [
      'src/**/*.spec.ts',
      'test/fixtures/**/*.spec.ts',
      'test/integration/**/*.spec.ts',
      ...defaultAcceptanceSpecs,
    ];

  const spec = acceptanceSpecs.find((candidate) => file === `apps/api/${candidate}`);
  if (!spec) throw new Error('Exact acceptance spec required');
  const path = resolve(import.meta.dirname, spec);
  if (realpathSync(path) !== path || !statSync(path).isFile())
    throw new Error('Expected a regular acceptance spec without symlinks');
  return [spec];
}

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
    include: apiSpecs(),
    passWithNoTests: false,
    restoreMocks: true,
  },
});
