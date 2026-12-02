import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

const contractsOutput = fileURLToPath(new URL('../contracts/dist/', import.meta.url));

export default defineConfig({
  envDir: false,
  publicDir: false,
  build: {
    target: 'es2024',
    minify: false,
    sourcemap: false,
    lib: { entry: 'src/index.ts', formats: ['es'], fileName: 'index' },
    license: { fileName: 'LICENSE.md' },
    rolldownOptions: {
      treeshake: {
        moduleSideEffects: (id) => !id.startsWith(contractsOutput),
      },
      output: {
        comments: { legal: true, annotation: false, jsdoc: false },
        minify: {
          compress: true,
          mangle: true,
          codegen: { removeWhitespace: true, legalComments: 'inline' },
        },
      },
    },
  },
  test: {
    name: 'messagebox-sdk',
    include: ['src/client.spec.ts'],
    environment: 'jsdom',
    environmentOptions: { jsdom: { url: 'https://parent.test' } },
    passWithNoTests: false,
  },
});
