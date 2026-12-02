import { defineConfig } from 'drizzle-kit';
import { z } from 'zod';

const config = z.object({ DATABASE_MIGRATION_URL: z.url() }).parse(process.env);
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/modules/*/infrastructure/persistence/*.table.ts',
  out: './drizzle',
  casing: 'snake_case',
  dbCredentials: { url: config.DATABASE_MIGRATION_URL },
});
