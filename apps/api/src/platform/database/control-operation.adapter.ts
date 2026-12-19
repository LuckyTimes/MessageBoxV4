import { z } from 'zod';
import { createHash } from 'node:crypto';
import {
  LocalSessionLookupPort,
  LocalSessionLookupRegistration,
  type LocalSessionLookupInput,
  LocalCredentialLookupPort,
  LocalCredentialLookupRegistration,
  type LocalCredentialLookupInput,
  type CredentialLookupStatements,
} from './control-operation.js';
import { DatabaseUnavailableError } from './transaction-runner.js';
import { Checkout, DatabasePool } from './transaction.js';

type LookupRows = readonly Readonly<Record<string, unknown>>[];
const sessionLookupSha256 = 'f8492fc0e9cceb926faa34ef69533d2286d50178da5b571166c9a7218a6a388e';
const sessionInput = z.strictObject({
  candidateTenantId: z.uuid().transform((value) => value.toLowerCase()),
  wholeCredentialSha256: z.string().regex(/^[0-9a-f]{64}$/),
});
const credentialInput = z.strictObject({
  candidateTenantId: z.uuid().transform((value) => value.toLowerCase()),
  email: z.string().min(1),
});
function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export class PinnedSessionLookupStatements extends LocalSessionLookupRegistration {
  private statement: string | undefined;
  registerSessionLookup(statement: string): void {
    if (digest(statement) !== sessionLookupSha256) throw new DatabaseUnavailableError();
    this.statement = statement;
  }
  requireSessionLookup(): string {
    if (!this.statement) throw new DatabaseUnavailableError();
    return this.statement;
  }
}
export class PinnedCredentialLookupStatements extends LocalCredentialLookupRegistration {
  private statements: CredentialLookupStatements | undefined;
  registerCredentialLookup(statements: CredentialLookupStatements): void {
    if (
      digest(statements.collationCheckSql) !==
        '958fae0afcdf4c1ed32a0a365fd20e717c4f89ecd9270388939a85966207204b' ||
      digest(statements.normalizeEmailSql) !==
        '97e593fbe2cbd8394abd873099839b459f97ef63de433747ac7655f0caa789e4' ||
      digest(statements.lookupSql) !==
        '2b9c58f85079813e8cef09b032387eb7630c33da85d5fa343017b3746f3414de'
    )
      throw new DatabaseUnavailableError();
    this.statements = Object.freeze({ ...statements });
  }
  requireCredentialLookup(): CredentialLookupStatements {
    if (!this.statements) throw new DatabaseUnavailableError();
    return this.statements;
  }
}
async function cleanCheckout(pool: DatabasePool, checkout: Checkout): Promise<void> {
  const timer = setTimeout(() => {
    pool.discard(checkout);
  }, 1000);
  try {
    if (checkout.client.getTransactionStatus() !== 'I') await checkout.client.query('ROLLBACK');
    await pool.release(checkout);
  } catch {
    pool.discard(checkout);
  } finally {
    clearTimeout(timer);
  }
}
async function readTransaction(
  checkout: Checkout,
  select: (checkout: Checkout) => Promise<LookupRows>,
): Promise<LookupRows> {
  await checkout.client.query('BEGIN ISOLATION LEVEL READ COMMITTED READ ONLY');
  await checkout.client.query("SELECT set_config('statement_timeout','1000',true)");
  const rows = await select(checkout);
  if (rows.length > 2) throw new DatabaseUnavailableError();
  await checkout.client.query('COMMIT');
  return Object.freeze(rows.map((row) => Object.freeze(row)));
}
export async function boundedRead(
  pool: DatabasePool,
  requestedSignal: AbortSignal | undefined,
  select: (checkout: Checkout) => Promise<LookupRows>,
): Promise<LookupRows> {
  const controller = new AbortController();
  const signal = requestedSignal
    ? AbortSignal.any([requestedSignal, controller.signal])
    : controller.signal;
  let checkout: Checkout | undefined;
  let rows: LookupRows;
  const abort = (): void => {
    if (checkout) pool.discard(checkout);
  };
  signal.addEventListener('abort', abort, { once: true });
  const timer = setTimeout(() => {
    controller.abort();
  }, 1000);
  try {
    checkout = await pool.checkout(signal);
    await pool.verify(checkout);
    const active = checkout;
    rows = await pool.withContext(active, () => readTransaction(active, select));
  } catch {
    throw new DatabaseUnavailableError();
  } finally {
    if (checkout) await cleanCheckout(pool, checkout);
    signal.removeEventListener('abort', abort);
    clearTimeout(timer);
  }
  if (signal.aborted) throw new DatabaseUnavailableError();
  return rows;
}
export class PostgresLocalSessionLookup extends LocalSessionLookupPort {
  constructor(
    private readonly pool: DatabasePool,
    private readonly statements: PinnedSessionLookupStatements,
  ) {
    super();
  }
  async lookup(input: LocalSessionLookupInput, signal?: AbortSignal): Promise<LookupRows> {
    const parsed = sessionInput.safeParse(input);
    if (!parsed.success) throw new DatabaseUnavailableError();
    const statement = this.statements.requireSessionLookup();
    const { candidateTenantId, wholeCredentialSha256 } = parsed.data;
    return boundedRead(this.pool, signal, async (checkout) => {
      await checkout.client.query(
        "SELECT set_config('messagebox.control_purpose',$1,true),set_config('messagebox.lookup_tenant_id',$2,true),set_config('messagebox.lookup_credential_sha256',$3,true)",
        ['identity.session.lookup', candidateTenantId, wholeCredentialSha256],
      );
      return (
        await checkout.client.query<Record<string, unknown>>(statement, [
          candidateTenantId,
          Buffer.from(wholeCredentialSha256, 'hex'),
        ])
      ).rows;
    });
  }
}
async function requireCollation(checkout: Checkout, statement: string): Promise<void> {
  const result = await checkout.client.query<{ valid: boolean }>(statement);
  if (result.rows.length !== 1 || result.rows[0]?.valid !== true)
    throw new DatabaseUnavailableError();
}
export class PostgresLocalCredentialLookup extends LocalCredentialLookupPort {
  constructor(
    private readonly pool: DatabasePool,
    private readonly statements: PinnedCredentialLookupStatements,
  ) {
    super();
  }
  async normalizeEmail(email: string, signal?: AbortSignal): Promise<string> {
    if (typeof email !== 'string' || email.length === 0) throw new DatabaseUnavailableError();
    const statements = this.statements.requireCredentialLookup();
    const rows = await boundedRead(this.pool, signal, async (checkout) => {
      await requireCollation(checkout, statements.collationCheckSql);
      return (
        await checkout.client.query<Record<string, unknown>>(statements.normalizeEmailSql, [email])
      ).rows;
    });
    const normalized = rows[0]?.['normalized_email'];
    if (rows.length !== 1 || typeof normalized !== 'string') throw new DatabaseUnavailableError();
    return normalized;
  }
  async checkEmailCollation(signal?: AbortSignal): Promise<void> {
    const statements = this.statements.requireCredentialLookup();
    await boundedRead(this.pool, signal, async (checkout) => {
      await requireCollation(checkout, statements.collationCheckSql);
      return [];
    });
  }
  async lookup(input: LocalCredentialLookupInput, signal?: AbortSignal): Promise<LookupRows> {
    const parsed = credentialInput.safeParse(input);
    if (!parsed.success) throw new DatabaseUnavailableError();
    const statements = this.statements.requireCredentialLookup();
    return boundedRead(this.pool, signal, async (checkout) => {
      await requireCollation(checkout, statements.collationCheckSql);
      const normalized = await checkout.client.query<{ normalized_email: unknown }>(
        statements.normalizeEmailSql,
        [parsed.data.email],
      );
      const email = normalized.rows[0]?.normalized_email;
      if (normalized.rows.length !== 1 || typeof email !== 'string')
        throw new DatabaseUnavailableError();
      await checkout.client.query(
        "SELECT set_config('messagebox.control_purpose',$1,true),set_config('messagebox.lookup_tenant_id',$2,true),set_config('messagebox.lookup_email_normalized',$3,true)",
        ['identity.local_credentials.lookup', parsed.data.candidateTenantId, email],
      );
      return (
        await checkout.client.query<Record<string, unknown>>(statements.lookupSql, [
          parsed.data.candidateTenantId,
          parsed.data.email,
        ])
      ).rows;
    });
  }
}
