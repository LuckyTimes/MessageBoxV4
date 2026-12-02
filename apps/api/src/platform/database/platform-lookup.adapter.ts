import { z } from 'zod';
import { createHash } from 'node:crypto';
import {
  PlatformSessionLookupPort,
  PlatformCredentialLookupPort,
  PlatformCredentialLookupRegistration,
  type CredentialLookupStatements,
} from './control-operation.js';
import type { PlatformControlRows } from './platform-control.js';
import { PinnedPlatformStatements } from './platform-control.adapter.js';
import { DatabasePool } from './transaction.js';
import { DatabaseUnavailableError } from './transaction-runner.js';
import { boundedRead } from './control-operation.adapter.js';
const platformLookupInput = z.strictObject({
  candidatePrincipalId: z.uuid(),
  wholeCredentialSha256: z.string().regex(/^[0-9a-f]{64}$/),
});
export class PostgresPlatformSessionLookup extends PlatformSessionLookupPort {
  constructor(
    private readonly pool: DatabasePool,
    private readonly statements: PinnedPlatformStatements,
  ) {
    super();
  }
  async lookup(
    input: Readonly<{ candidatePrincipalId: string; wholeCredentialSha256: string }>,
    signal?: AbortSignal,
  ): Promise<PlatformControlRows> {
    const parsed = platformLookupInput.safeParse(input);
    if (!parsed.success) throw new DatabaseUnavailableError();
    const value = parsed.data;
    const statement = this.statements.require('identity.platform-session.current');
    return boundedRead(this.pool, signal, async (checkout) => {
      await checkout.client.query(
        "SELECT set_config('messagebox.control_purpose','identity.platform-session.lookup',true),set_config('messagebox.platform_principal_id',$1,true),set_config('messagebox.platform_session_sha256',$2,true)",
        [value.candidatePrincipalId, value.wholeCredentialSha256],
      );
      return (
        await checkout.client.query<Record<string, unknown>>(statement, [
          value.candidatePrincipalId,
          Buffer.from(value.wholeCredentialSha256, 'hex'),
        ])
      ).rows;
    });
  }
}

export class PinnedPlatformCredentialStatements extends PlatformCredentialLookupRegistration {
  private statements: CredentialLookupStatements | undefined;
  registerPlatformCredentialLookup(statements: CredentialLookupStatements): void {
    const hash = (value: string): string => createHash('sha256').update(value).digest('hex');
    if (
      hash(statements.collationCheckSql) !==
        '958fae0afcdf4c1ed32a0a365fd20e717c4f89ecd9270388939a85966207204b' ||
      hash(statements.normalizeEmailSql) !==
        '97e593fbe2cbd8394abd873099839b459f97ef63de433747ac7655f0caa789e4' ||
      hash(statements.lookupSql) !==
        '9648c137335605f2cfa50c4f561b56e5d0a647896c8ab581f28148b2dbb48a99'
    )
      throw new DatabaseUnavailableError();
    this.statements = Object.freeze({ ...statements });
  }
  require(): CredentialLookupStatements {
    if (!this.statements) throw new DatabaseUnavailableError();
    return this.statements;
  }
}
export class PostgresPlatformCredentialLookup extends PlatformCredentialLookupPort {
  constructor(
    private readonly pool: DatabasePool,
    private readonly statements: PinnedPlatformCredentialStatements,
  ) {
    super();
  }
  async lookup(
    input: Readonly<{ email: string }>,
    signal?: AbortSignal,
  ): Promise<PlatformControlRows> {
    const parsed = z.strictObject({ email: z.string().min(1) }).safeParse(input);
    if (!parsed.success) throw new DatabaseUnavailableError();
    const statements = this.statements.require();
    return boundedRead(this.pool, signal, async (checkout) => {
      const collation = await checkout.client.query<{ valid: boolean }>(
        statements.collationCheckSql,
      );
      if (collation.rows.length !== 1 || collation.rows[0]?.valid !== true)
        throw new DatabaseUnavailableError();
      const normalized = await checkout.client.query<{ normalized_email: unknown }>(
        statements.normalizeEmailSql,
        [parsed.data.email],
      );
      const email = normalized.rows[0]?.normalized_email;
      if (normalized.rows.length !== 1 || typeof email !== 'string')
        throw new DatabaseUnavailableError();
      await checkout.client.query(
        "SELECT set_config('messagebox.control_purpose','identity.platform-credential.lookup',true),set_config('messagebox.platform_email_normalized',$1,true)",
        [email],
      );
      return (
        await checkout.client.query<Record<string, unknown>>(statements.lookupSql, [
          parsed.data.email,
        ])
      ).rows;
    });
  }
}
