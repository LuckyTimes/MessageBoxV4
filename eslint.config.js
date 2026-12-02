// ESLint 10 flat config for the whole monorepo.
// Architecture boundaries (rules/architecture.md) are enforced with `no-restricted-imports`.
// NOTE: a later config object REPLACES (does not merge) the same rule, so every boundary block
// below is built from shared pattern lists.
import js from '@eslint/js';
import { defineConfig, globalIgnores } from 'eslint/config';
import prettierConfig from 'eslint-config-prettier';
import reactHooks from 'eslint-plugin-react-hooks';
import globals from 'globals';
import tseslint from 'typescript-eslint';

/** @param {string} regex @param {string} message */
const forbid = (regex, message) => ({ regex, message });

/** @param {readonly string[]} names @param {string} message */
const forbidPackages = (names, message) => ({ group: [...names], message });

/** @param {...object} patterns */
const restrictImports = (...patterns) => ({
  'no-restricted-imports': ['error', { patterns }],
});

const DB_PACKAGES = ['drizzle-orm', 'drizzle-orm/*', 'drizzle-kit', 'pg'];

// ---------- apps/api ----------
const apiCommon = [
  forbid('^#modules/[^/]+/.+', 'Import other modules only via their public API: #modules/<name>.'),
  forbid(
    '^(\\.\\./){2,}(platform|shared|modules)/',
    'Use #platform/*, #shared/* or #modules/<name> instead of deep relative paths.',
  ),
  forbid('(^|/)apps/web(/|$)', 'apps/api must never import apps/web.'),
];
const apiModule = [
  ...apiCommon,
  forbid('^(\\.\\./){3,}', 'Do not leave the module via relative paths. Use #modules/*, #platform/*, #shared/*.'),
  forbid(
    '^\\.\\./\\.\\./(?!(domain|application|infrastructure|presentation)/)',
    'Cross-module relative import. Use #modules/<name>.',
  ),
];

// ---------- apps/web ----------
const webCommon = [
  forbid('^(\\.\\./){2,}', 'Use #pages/<x>, #features/<x>, #shared/<segment> instead of deep relative paths.'),
  forbid('^#(features|pages|shared)/[^/]+/.+', 'Import slices only via their public API (index.ts).'),
  forbid('(^|/)apps/api(/|$)', 'apps/web must never import apps/api. Use @app/contracts.'),
];

const dashboardScripts = 'memory/plans/0067-messagebox-v4/dashboard/*.js';

export default defineConfig([
  globalIgnores([
    '**/node_modules/',
    '**/dist/',
    '**/coverage/',
    '.pnpm-store/',
    '.cache/',
    'templates/',
    '**/drizzle/',
  ]),

  js.configs.recommended,
  tseslint.configs.strictTypeChecked,
  tseslint.configs.stylisticTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: { allowDefaultProject: ['*.js'] },
        tsconfigRootDir: import.meta.dirname,
      },
    },
    linterOptions: { reportUnusedDisableDirectives: 'error' },
  },
  {
    files: ['**/*.{js,mjs,cjs}'],
    ignores: [dashboardScripts],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { globals: globals.node },
  },

  // index.html loads classic scripts so the dashboard also works over file://.
  {
    files: [dashboardScripts],
    extends: [tseslint.configs.disableTypeChecked],
    languageOptions: { sourceType: 'script', globals: globals.browser },
  },

  // ---------- TypeScript: quality rules for all packages ----------
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/consistent-type-imports': [
        'error',
        { prefer: 'type-imports', fixStyle: 'separate-type-imports' },
      ],
      '@typescript-eslint/no-import-type-side-effects': 'error',
      '@typescript-eslint/explicit-member-accessibility': ['error', { accessibility: 'no-public' }],
      '@typescript-eslint/explicit-module-boundary-types': 'error',
      '@typescript-eslint/switch-exhaustiveness-check': [
        'error',
        { considerDefaultExhaustiveForUnions: true },
      ],
      '@typescript-eslint/prefer-readonly': 'error',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'all' },
      ],
      '@typescript-eslint/restrict-template-expressions': ['error', { allowNumber: true }],
      '@typescript-eslint/max-params': ['error', { max: 4 }],
      '@typescript-eslint/naming-convention': [
        'error',
        { selector: 'default', format: ['camelCase'], leadingUnderscore: 'allow' },
        // PascalCase: React components, Zod schemas, `as const` objects. UPPER_CASE: true constants.
        { selector: 'variable', format: ['camelCase', 'PascalCase', 'UPPER_CASE'] },
        { selector: 'function', format: ['camelCase', 'PascalCase'] },
        { selector: 'parameter', format: ['camelCase'], leadingUnderscore: 'allow' },
        { selector: 'typeLike', format: ['PascalCase'] },
        {
          selector: 'interface',
          format: ['PascalCase'],
          custom: { regex: '^I[A-Z]', match: false },
        },
        // External shapes (HTTP headers, env, SQL columns, JSON) keep their own naming.
        { selector: ['objectLiteralProperty', 'typeProperty'], format: null },
        { selector: 'import', format: null },
      ],
      'no-restricted-syntax': [
        'error',
        {
          selector: 'TSEnumDeclaration',
          message: 'Use an `as const` object + union type instead of enum.',
        },
        { selector: 'ExportDefaultDeclaration', message: 'Use named exports.' },
      ],
      'no-console': 'error',
      'no-param-reassign': 'error',
      eqeqeq: ['error', 'always'],
      complexity: ['error', 10],
      'max-depth': ['error', 3],
      'max-lines': ['error', { max: 300, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': [
        'error',
        { max: 50, skipBlankLines: true, skipComments: true },
      ],
    },
  },

  // Framework config files need default exports.
  {
    files: ['**/*.config.{ts,js,mjs}'],
    rules: { 'no-restricted-syntax': 'off' },
  },

  // Tests: allow long describe blocks and unbound methods in expectations.
  {
    files: ['**/*.spec.{ts,tsx}', '**/*.test.{ts,tsx}'],
    rules: {
      'max-lines-per-function': 'off',
      '@typescript-eslint/unbound-method': 'off',
    },
  },

  // ---------- apps/api (NestJS) ----------
  {
    files: ['apps/api/**/*.ts'],
    languageOptions: { globals: globals.node },
    rules: {
      // emitDecoratorMetadata needs injected classes imported as VALUES; type-only imports break DI.
      '@typescript-eslint/consistent-type-imports': 'off',
      '@typescript-eslint/no-extraneous-class': ['error', { allowWithDecorator: true }],
      ...restrictImports(...apiCommon),
    },
  },
  {
    files: ['apps/api/src/modules/*/*.ts'],
    rules: restrictImports(
      ...apiCommon,
      forbid('^\\.\\./', 'Module root files must not import outside the module. Use #modules/<name>.'),
    ),
  },
  {
    files: ['apps/api/src/modules/*/domain/**/*.ts'],
    rules: restrictImports(
      ...apiModule,
      forbid('^(\\.\\./){1,2}(application|infrastructure|presentation)/', 'domain must not depend on outer layers.'),
      forbid('^#platform/', 'domain must not depend on platform.'),
      forbidPackages(
        ['@nestjs/*', 'zod', '@app/contracts', ...DB_PACKAGES],
        'domain is framework-free (rules/architecture.md §3).',
      ),
    ),
  },
  {
    files: ['apps/api/src/modules/*/application/**/*.ts'],
    rules: restrictImports(
      ...apiModule,
      forbid('^(\\.\\./){1,2}(infrastructure|presentation)/', 'application depends only on domain ports.'),
      forbidPackages(DB_PACKAGES, 'Database access belongs to infrastructure/.'),
    ),
  },
  {
    files: ['apps/api/src/modules/*/presentation/**/*.ts'],
    rules: restrictImports(
      ...apiModule,
      forbid('^(\\.\\./){1,2}infrastructure/', 'presentation calls application use cases, not infrastructure.'),
      forbidPackages(DB_PACKAGES, 'Database access belongs to infrastructure/.'),
    ),
  },
  {
    files: ['apps/api/src/modules/*/infrastructure/**/*.ts'],
    rules: restrictImports(
      ...apiModule,
      forbid('^(\\.\\./){1,2}presentation/', 'infrastructure must not depend on presentation.'),
    ),
  },
  {
    files: ['apps/api/src/shared/**/*.ts'],
    rules: restrictImports(
      ...apiCommon,
      forbid('^#(modules|platform)/', 'shared kernel must not depend on modules or platform.'),
      forbidPackages(['@nestjs/*', ...DB_PACKAGES], 'shared kernel is framework-free.'),
    ),
  },
  {
    files: ['apps/api/src/platform/**/*.ts'],
    rules: restrictImports(...apiCommon, forbid('^#modules/', 'platform must not know feature modules.')),
  },

  // ---------- apps/web (React) ----------
  {
    files: ['apps/web/**/*.{ts,tsx}'],
    extends: [reactHooks.configs.flat['recommended-latest']],
    languageOptions: { globals: globals.browser },
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Use the HTTP client from #shared/api.' },
        { name: 'localStorage', message: 'Do not store data in localStorage without an ADR.' },
      ],
      ...restrictImports(...webCommon),
    },
  },
  {
    files: ['apps/web/src/shared/**/*.{ts,tsx}'],
    rules: restrictImports(...webCommon, forbid('^#(pages|features)/', 'shared must not import upper layers.')),
  },
  {
    files: ['apps/web/src/shared/api/**/*.ts'],
    rules: { 'no-restricted-globals': 'off' },
  },
  {
    files: ['apps/web/src/features/**/*.{ts,tsx}'],
    rules: restrictImports(
      ...webCommon,
      forbid('^#(pages|features)/', 'features may import only #shared/* and @app/contracts.'),
    ),
  },
  {
    files: ['apps/web/src/pages/**/*.{ts,tsx}'],
    rules: restrictImports(...webCommon, forbid('^#pages/', 'pages may import features and shared only.')),
  },

  // ---------- packages/contracts ----------
  {
    files: ['packages/contracts/**/*.ts'],
    rules: restrictImports(
      forbid('^(?!zod$|zod/|\\.{1,2}/)', 'contracts may import only zod and its own files.'),
    ),
  },

  {
    files: ['packages/contracts/**/*.spec.ts'],
    languageOptions: {
      parserOptions: { projectService: false, project: './packages/contracts/tsconfig.test.json' },
    },
    rules: restrictImports(
      forbid('^(?!vitest$|zod$|zod/|\\.{1,2}/)', 'Contract specs may import vitest, zod and their own files only.'),
    ),
  },
  {
    files: ['apps/api/test/**/*.ts', 'apps/api/vitest.config.ts'],
    languageOptions: {
      parserOptions: { projectService: false, project: './apps/api/tsconfig.test.json' },
    },
  },

  {
    files: ['apps/web/src/app/theme/appearance.ts', 'apps/web/src/app/theme/ThemeProvider.tsx'],
    rules: {
      'no-restricted-globals': [
        'error',
        { name: 'fetch', message: 'Use the HTTP client from #shared/api.' },
      ],
    },
  },

  // Must be last: turns off rules that conflict with Prettier.
  prettierConfig,
]);
