import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  LoginAttemptWritePort,
  LoginAttemptWriteRegistration,
  SecurityDenialWritePort,
  SecurityDenialWriteRegistration,
  type LoginAttemptStatements,
  type LoginAttemptReservation,
  type SecurityDenialInput,
} from './control-write.js';
import { Checkout, DatabasePool } from './transaction.js';
import { CommitUnknownError, DatabaseUnavailableError } from './transaction-runner.js';
import { executeControlWrite } from './control-write.transaction.js';

const rateHashes: Readonly<Record<keyof LoginAttemptStatements, string>> = {
  updateExisting: '0672f2df97047a285fb6566b5f4a231a9d4e1921bbdf1b22ae765e2704b0546f',
  allocationLock: '4bbfbad42aa6ae5474e21d4e5ea2b1bdd8b012f2d0724b2d5ab3aa17d8c91765',
  recheckExisting: '0672f2df97047a285fb6566b5f4a231a9d4e1921bbdf1b22ae765e2704b0546f',
  cleanupExpired: 'c78e92bacd56f408e9c768c027067a54e6c415d9a3f7db762c6dffb2e9854d17',
  countBuckets: 'e2d6117c81029dbb749d64a9a676200a680753f481750ae4d6d3f58fd1bfbf68',
  insertNew: '5abcfd1251b4fb4db3163bc5fcdf0dd37b0b6e6560b2786227ee32ace665cb00',
};
function hash(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
export class PinnedLoginAttemptStatements extends LoginAttemptWriteRegistration {
  private statements: LoginAttemptStatements | undefined;
  registerLoginAttempt(statements: LoginAttemptStatements): void {
    for (const [key, value] of Object.entries(rateHashes)) {
      const statement: unknown = Reflect.get(statements, key);
      if (typeof statement !== 'string' || hash(statement) !== value)
        throw new DatabaseUnavailableError();
    }
    this.statements = Object.freeze({ ...statements });
  }
  require(): LoginAttemptStatements {
    if (!this.statements) throw new DatabaseUnavailableError();
    return this.statements;
  }
}
export class PinnedSecurityDenialStatement extends SecurityDenialWriteRegistration {
  private statement: string | undefined;
  registerSecurityDenial(statement: string): void {
    if (hash(statement) !== 'c4c766f07c0fe390a4bca34dddc6b0bf57eb5f58f99c4e227d3b818565c86e5f')
      throw new DatabaseUnavailableError();
    this.statement = statement;
  }
  require(): string {
    if (!this.statement) throw new DatabaseUnavailableError();
    return this.statement;
  }
}
const rateInput = z.strictObject({ bucketDigest: z.string().regex(/^[0-9a-f]{64}$/) });
const reservationRow = z.discriminatedUnion('allowed', [
  z.strictObject({ allowed: z.literal(true), retry_after_seconds: z.literal(0) }),
  z.strictObject({
    allowed: z.literal(false),
    retry_after_seconds: z.number().int().min(1).max(901),
  }),
]);
function reservation(rows: readonly Readonly<Record<string, unknown>>[]): LoginAttemptReservation {
  if (rows.length !== 1) throw new DatabaseUnavailableError();
  const parsed = reservationRow.safeParse(rows[0]);
  if (!parsed.success) throw new DatabaseUnavailableError();
  return Object.freeze({
    allowed: parsed.data.allowed,
    retryAfterSeconds: parsed.data.retry_after_seconds,
  });
}
async function purpose(checkout: Checkout, value: string): Promise<void> {
  await checkout.client.query("SELECT set_config('messagebox.control_purpose',$1,true)", [value]);
}
export class PostgresLoginAttemptWrite extends LoginAttemptWritePort {
  constructor(
    private readonly pool: DatabasePool,
    private readonly registry: PinnedLoginAttemptStatements,
  ) {
    super();
  }
  async reserveLoginAttempt(
    input: Readonly<{ bucketDigest: string }>,
    signal?: AbortSignal,
  ): Promise<LoginAttemptReservation> {
    const parsed = rateInput.safeParse(input);
    if (!parsed.success) throw new DatabaseUnavailableError();
    const statements = this.registry.require();
    return executeControlWrite(this.pool, 1000, signal, async (checkout) => {
      await checkout.client.query("SELECT set_config('messagebox.login_bucket_sha256',$1,true)", [
        parsed.data.bucketDigest,
      ]);
      await purpose(checkout, 'identity.login_attempt.reserve');
      const key = Buffer.from(parsed.data.bucketDigest, 'hex');
      const existing = await checkout.client.query<Record<string, unknown>>(
        statements.updateExisting,
        [key],
      );
      if (existing.rows.length > 0) return reservation(existing.rows);
      return this.allocate(checkout, statements, key);
    });
  }
  private async allocate(
    checkout: Checkout,
    statements: LoginAttemptStatements,
    key: Buffer,
  ): Promise<LoginAttemptReservation> {
    await purpose(checkout, 'identity.login_attempt.maintenance');
    await checkout.client.query(statements.allocationLock);
    await purpose(checkout, 'identity.login_attempt.reserve');
    const existing = await checkout.client.query<Record<string, unknown>>(
      statements.recheckExisting,
      [key],
    );
    if (existing.rows.length > 0) return reservation(existing.rows);
    await purpose(checkout, 'identity.login_attempt.maintenance');
    await checkout.client.query(statements.cleanupExpired);
    const count = await checkout.client.query<{ bucket_count: number }>(statements.countBuckets);
    const size = count.rows[0]?.bucket_count;
    if (
      count.rows.length !== 1 ||
      size === undefined ||
      !Number.isInteger(size) ||
      size < 0 ||
      size >= 100000
    )
      throw new DatabaseUnavailableError();
    await purpose(checkout, 'identity.login_attempt.reserve');
    return reservation(
      (await checkout.client.query<Record<string, unknown>>(statements.insertNew, [key])).rows,
    );
  }
}
const denialInput = z.strictObject({
  eventId: z.uuid(),
  correlationId: z.uuid(),
  action: z.enum(['authentication_denied', 'sso_denied', 'embed_denied']),
  reason: z.enum([
    'AUTHENTICATION_REQUIRED',
    'SESSION_UNAVAILABLE',
    'ACCESS_DENIED',
    'LAUNCH_UNAVAILABLE',
    'RATE_LIMITED',
  ]),
  httpStatus: z.union([z.literal(401), z.literal(403), z.literal(410), z.literal(429)]),
});
const denialStatus = {
  AUTHENTICATION_REQUIRED: 401,
  SESSION_UNAVAILABLE: 401,
  ACCESS_DENIED: 403,
  LAUNCH_UNAVAILABLE: 410,
  RATE_LIMITED: 429,
};
export class PostgresSecurityDenialWrite extends SecurityDenialWritePort {
  constructor(
    private readonly pool: DatabasePool,
    private readonly registry: PinnedSecurityDenialStatement,
  ) {
    super();
  }
  async append(
    input: SecurityDenialInput,
    signal?: AbortSignal,
  ): Promise<'recorded' | 'failed_safe' | 'unknown'> {
    try {
      const parsed = denialInput.safeParse(input);
      if (!parsed.success) throw new DatabaseUnavailableError();
      const value = parsed.data;
      if (
        denialStatus[value.reason] !== value.httpStatus ||
        (value.action === 'authentication_denied' && value.reason === 'LAUNCH_UNAVAILABLE')
      )
        throw new DatabaseUnavailableError();
      const statement = this.registry.require();
      await executeControlWrite(this.pool, 250, signal, async (checkout) => {
        await purpose(checkout, 'platform-security-denial-v1');
        const result = await checkout.client.query(statement, [
          value.eventId,
          value.action,
          value.reason,
          value.httpStatus,
          value.correlationId,
        ]);
        if (result.rowCount !== 1) throw new DatabaseUnavailableError();
      });
      return 'recorded';
    } catch (error) {
      return error instanceof CommitUnknownError ? 'unknown' : 'failed_safe';
    }
  }
}
