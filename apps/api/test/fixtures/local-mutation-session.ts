import { vi } from 'vitest';
import { randomUUID } from 'node:crypto';
import { AppConfig } from '#platform/config/app-config';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { RecordEventUseCase } from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';
import { CurrentLocalCookieAuthentication } from '../../src/modules/identity/presentation/local-auth.transport.js';
import { CurrentLocalMutationSession } from '../../src/modules/identity/infrastructure/local-mutation-session.adapter.js';
import {
  createLocalCredential,
  parseLocalCredential,
} from '../../src/modules/identity/infrastructure/local-auth-adapter.js';
import {
  deriveLocalSessionCsrf,
  hashLocalCsrf,
} from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import {
  openMembershipTerminalFixture,
  terminalHeaders,
  terminalOrigin,
  type MembershipTerminalFixture,
} from './local-membership-terminal-session.js';
import type { LocalAuthScenario } from './local-auth.js';

export function mutationBarrier(): { ready: Promise<void>; release(): void } {
  let resolve: (() => void) | undefined;
  const ready = new Promise<void>((done) => {
    resolve = done;
  });
  return {
    ready,
    release(): void {
      if (!resolve) throw new Error('Uninitialized mutation barrier');
      resolve();
    },
  };
}

interface LocalMutationSessionRow {
  version: string;
  revoked: boolean;
  auth: string;
  membership: string;
  credential: string;
}

export class LocalMutationFixture {
  private readonly intents = new Set<object>();
  constructor(
    readonly base: MembershipTerminalFixture,
    readonly facade: CurrentLocalMutationSession,
    private readonly audit: RecordEventUseCase,
  ) {}

  scenario(): Promise<LocalAuthScenario> {
    return this.base.scenario();
  }

  async prepare(s: LocalAuthScenario): Promise<object> {
    const intent = await this.facade.prepare(terminalHeaders(s));
    this.intents.add(intent);
    return intent;
  }

  async run<T>(
    s: LocalAuthScenario,
    intent: object,
    work: (scope: TransactionScope) => Promise<T>,
  ): Promise<T> {
    return this.base.core.runner.run(
      {
        admission: this.facade.proof(intent),
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: s.tenantId,
            resourceId: s.tenantId,
            mode: 'shared',
          },
        ],
      },
      work,
    );
  }

  async write(scope: TransactionScope, s: LocalAuthScenario, id: string): Promise<void> {
    const result = await this.audit.execute(
      scope,
      {
        tenantId: s.tenantId,
        actorId: s.actorId,
      },
      {
        schemaVersion: 1,
        id,
        tenantId: s.tenantId,
        actorId: s.actorId,
        entityId: s.actorId,
        correlationId: randomUUID(),
        occurredAt: new Date().toISOString(),
        action: 'admin.change',
        level: 'info',
        outcome: 'completed',
        reason: 'none',
      },
    );
    if (result !== 'staged') throw new Error('Actual mutation audit write did not stage');
  }

  async count(id: string): Promise<number> {
    const result = await this.base.seed.database.admin.query<{ count: number }>(
      'SELECT count(*)::int AS count FROM audit.events WHERE id=$1',
      [id],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Missing audit count');
    return row.count;
  }

  async session(s: LocalAuthScenario): Promise<LocalMutationSessionRow> {
    const result = await this.base.seed.database.admin.query<LocalMutationSessionRow>(
      'SELECT row_version::text AS version, revoked_at IS NOT NULL AS revoked, auth_revision::text AS auth, membership_revision::text AS membership, credential_revision::text AS credential FROM identity.local_auth_sessions WHERE id=$1',
      [s.sessionId],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Missing original synthetic session');
    return row;
  }

  async csrfWriteAllowed(): Promise<boolean> {
    const result = await this.base.seed.database.admin.query<{ allowed: boolean }>(
      "SELECT has_column_privilege('mb4_runtime','identity.local_auth_sessions','csrf_hash','UPDATE') AS allowed",
    );
    const row = result.rows[0];
    if (!row) throw new Error('Missing actual runtime privilege');
    return row.allowed;
  }

  async replaceCsrf(s: LocalAuthScenario): Promise<void> {
    const result = await this.base.seed.database.admin.query(
      'UPDATE identity.local_auth_sessions SET csrf_hash=$1 WHERE id=$2',
      [Buffer.alloc(32, 26), s.sessionId],
    );
    if (result.rowCount !== 1) throw new Error('Synthetic CSRF replacement failed');
  }

  replaceAfterNextSessionRead(s: LocalAuthScenario, trace: string[]): void {
    const read = this.base.core.reader.findCurrent.bind(this.base.core.reader);
    vi.spyOn(this.base.core.reader, 'findCurrent').mockImplementationOnce(async (...args) => {
      const current = await read(...args);
      trace.push('runner_final_session_read');
      await this.replaceCsrf(s);
      trace.push('controlled_admin_csrf_replaced');
      return current;
    });
  }

  async restoreCsrf(s: LocalAuthScenario): Promise<void> {
    const result = await this.base.seed.database.admin.query(
      'UPDATE identity.local_auth_sessions SET csrf_hash=$1 WHERE id=$2',
      [hashLocalCsrf(deriveLocalSessionCsrf(s.cookie)), s.sessionId],
    );
    if (result.rowCount !== 1) throw new Error('Synthetic CSRF restore failed');
  }

  async shortExpiry(s: LocalAuthScenario): Promise<string> {
    const result = await this.base.seed.database.admin.query<{ expiry: string }>(
      `UPDATE identity.local_auth_sessions SET expires_at=clock_timestamp()+interval '1 second' WHERE id=$1 RETURNING to_char(expires_at AT TIME ZONE 'UTC','YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS expiry`,
      [s.sessionId],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Synthetic expiry setup failed');
    return row.expiry;
  }

  async revoke(s: LocalAuthScenario): Promise<void> {
    const cookie = createLocalCredential(s.tenantId);
    const admin = this.base.seed.database.admin;
    const inserted = await admin.query(
      "INSERT INTO identity.local_auth_sessions(id,tenant_id,user_id,membership_id,token_hash,csrf_hash,credential_revision,auth_revision,membership_revision,row_version,expires_at) SELECT $1,$2,$3,m.id,$4,$5,1,m.auth_revision,m.membership_revision,1,now()+interval '1 hour' FROM identity.memberships m WHERE m.tenant_id=$2 AND m.user_id=$3",
      [
        randomUUID(),
        s.tenantId,
        s.targetId,
        Buffer.from(parseLocalCredential(cookie).credentialHash, 'hex'),
        hashLocalCsrf(deriveLocalSessionCsrf(cookie)),
      ],
    );
    if (inserted.rowCount !== 1) throw new Error('Synthetic other-admin session setup failed');
    const proof = await this.base.core.authentication.verifyCookie(cookie);
    await this.base.core.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: s.tenantId,
            resourceId: s.tenantId,
            mode: 'exclusive',
          },
        ],
      },
      async (scope) => {
        await this.base.core.identity.revokeSessions(scope, {
          userId: s.actorId,
          expectedConfigVersion: 1n,
        });
      },
    );
  }

  async foreign(
    s: LocalAuthScenario,
  ): Promise<{ facade: CurrentLocalMutationSession; intent: object }> {
    const authentication = this.base.seed.services.authentication;
    const config = new AppConfig({
      NODE_ENV: 'test',
      PORT: 3000,
      CORS_ORIGINS: '',
      DATABASE_URL: this.base.seed.database.runtimeUrl,
      LOCAL_AUTH_PUBLIC_ORIGIN: terminalOrigin,
    });
    const cookies = new CurrentLocalCookieAuthentication(
      authentication,
      this.base.core.reader,
      config,
    );
    const facade = new CurrentLocalMutationSession(cookies, authentication);
    return { facade, intent: await facade.prepare(terminalHeaders(s)) };
  }

  async close(): Promise<void> {
    for (const intent of this.intents) this.facade.finish(intent);
    await this.base.close();
  }
}

export async function openLocalMutationFixture(): Promise<LocalMutationFixture> {
  const base = await openMembershipTerminalFixture();
  try {
    const config = new AppConfig({
      NODE_ENV: 'test',
      PORT: 3000,
      CORS_ORIGINS: '',
      DATABASE_URL: base.seed.database.runtimeUrl,
      LOCAL_AUTH_PUBLIC_ORIGIN: terminalOrigin,
    });
    const core = base.core;
    const cookies = new CurrentLocalCookieAuthentication(core.authentication, core.reader, config);
    const facade = new CurrentLocalMutationSession(cookies, core.authentication);
    const audit = new RecordEventUseCase(core.runner, new DrizzleAuditRepository(core.database));
    return new LocalMutationFixture(base, facade, audit);
  } catch (error) {
    await base.close();
    throw error;
  }
}
