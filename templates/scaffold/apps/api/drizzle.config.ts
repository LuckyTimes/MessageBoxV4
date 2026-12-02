import { defineConfig } from 'drizzle-kit';

// Each module owns its tables in its own Postgres schema (rules/database.md).
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/modules/*/infrastructure/persistence/*.table.ts',
  out: './drizzle',
  casing: 'snake_case',
  strict: true,
  verbose: true,
  dbCredentials: {
    url: process.env['DATABASE_URL'] ?? '',
  },
});
