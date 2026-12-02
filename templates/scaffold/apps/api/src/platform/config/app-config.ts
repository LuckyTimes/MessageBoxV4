import { z } from 'zod';

import { type Env, EnvSchema } from './env.schema.js';

/** Typed, validated configuration. The only class allowed to read `process.env` (via `fromEnv`). */
export class AppConfig {
  private constructor(private readonly env: Env) {}

  static fromEnv(source: NodeJS.ProcessEnv): AppConfig {
    const result = EnvSchema.safeParse(source);
    if (!result.success) {
      throw new Error(`Invalid environment:\n${z.prettifyError(result.error)}`);
    }
    return new AppConfig(result.data);
  }

  get isProduction(): boolean {
    return this.env.NODE_ENV === 'production';
  }

  get port(): number {
    return this.env.PORT;
  }

  get databaseUrl(): string {
    return this.env.DATABASE_URL;
  }

  get corsOrigins(): readonly string[] {
    return this.env.CORS_ORIGINS;
  }
}
