import { mkdir, writeFile } from 'node:fs/promises';
import {
  ProviderStopExecutor,
  ProviderAccountLifecycleFacade,
} from '../../src/modules/connections/index.js';
import {
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
} from '../../src/modules/identity/index.js';
import { TransactionRunner } from '../../src/platform/database/transaction-runner.js';
import type { SessionLockHandle } from '../../src/platform/database/transaction-scope.js';
import { ProviderDispatchPermits } from '../../src/modules/connections/infrastructure/provider-dispatch-permit.js';
import { PrivateProviderStopTransport } from '../../src/modules/connections/infrastructure/provider-private-stop-transport.js';
import { randomUUID, createHash } from 'node:crypto';
import type {
  ProviderAccountAdministrationFixture,
  HttpAccount,
} from './provider-account-administration.js';
import { accountHttp } from './provider-account-administration-http.js';

export class AccountLifecycleData {
  private readonly records: Readonly<{
    tenant: string;
    subject: string;
    conversation: string;
    ids: string[];
  }>[] = [];
  constructor(readonly fixture: ProviderAccountAdministrationFixture) {}
  get permits(): ProviderDispatchPermits {
    const app = this.fixture.app;
    if (!app) throw new Error('Missing genuine application');
    return app.get(ProviderDispatchPermits);
  }
  get transport(): PrivateProviderStopTransport {
    const app = this.fixture.app;
    if (!app) throw new Error('Missing genuine application');
    return app.get(PrivateProviderStopTransport);
  }
  async withLocks<T>(
    account: HttpAccount,
    work: (handle: SessionLockHandle, proof: object) => Promise<T>,
  ): Promise<T> {
    const app = this.fixture.app;
    if (!app) throw new Error('Missing genuine application');
    const proof = await app.get(LocalCookieAuthenticationFacade).verify({
      cookie: 'mb_session=' + account.scenario.cookie,
      authorization: undefined,
    });
    const authority = app.get(LocalAuthenticationFacade).resolve(proof);
    return app.get(TransactionRunner).withSessionLocks(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId: authority.tenantId,
            resourceId: authority.tenantId,
            mode: 'exclusive',
          },
          {
            rank: 20,
            namespace: 'connections-account',
            tenantId: authority.tenantId,
            resourceId: account.account.id,
            mode: 'exclusive',
          },
        ],
      },
      (handle) => work(handle, proof),
    );
  }
  async permit(account: HttpAccount): Promise<object> {
    return this.withLocks(account, async (handle, proof) => {
      const result = await this.permits.issue(handle, {
        proof,
        accountId: account.account.id,
        signal: new AbortController().signal,
      });
      if (result.state !== 'permitted') throw new Error('Expected genuinely issued test permit');
      return result.permit;
    });
  }
  async messages(account: HttpAccount): Promise<string[]> {
    const db = this.fixture.resources.accounts.access.database.admin;
    const tenant = account.scenario.tenantId;
    const subject = randomUUID();
    const conversation = randomUUID();
    const ids = Array.from({ length: 5 }, () => randomUUID());
    this.records.push({ tenant, subject, conversation, ids });
    await db.query(
      'INSERT INTO messaging.subjects(id,tenant_id,kind,display_name) VALUES($1,$2,$3,$4)',
      [subject, tenant, 'conversation', 'Preserved history'],
    );
    await db.query(
      'INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity) VALUES($1,$2,$3,$4,$5,$6::jsonb)',
      [
        conversation,
        tenant,
        subject,
        account.account.id,
        randomUUID(),
        JSON.stringify({ native: 'preserved-identity' }),
      ],
    );
    for (const [index, status] of ['queued', 'sending', 'unknown', 'delivered', 'queued'].entries())
      await db.query(
        'INSERT INTO messaging.messages (id,tenant_id,subject_id,conversation_id,account_id,direction,source,author,text,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8::jsonb,$9,$10)',
        [
          ids[index],
          tenant,
          subject,
          conversation,
          account.account.id,
          index === 4 ? 'inbound' : 'outbound',
          'fixture',
          '{}',
          'Preserved text',
          status,
        ],
      );
    return ids;
  }
  async rows(account: HttpAccount): Promise<readonly Record<string, unknown>[]> {
    const result = await this.fixture.resources.accounts.access.database.admin.query<
      Record<string, unknown>
    >(
      'SELECT id,direction,status,error FROM messaging.messages WHERE tenant_id=$1 AND account_id=$2 ORDER BY id',
      [account.scenario.tenantId, account.account.id],
    );
    return result.rows;
  }
  async preservedHash(account: HttpAccount): Promise<string> {
    const result = await this.fixture.resources.accounts.access.database.admin.query<{
      value: string;
    }>(
      "SELECT coalesce(jsonb_agg(to_jsonb(m)-'status'-'error'-'updated_at' ORDER BY id),'[]'::jsonb)::text AS value FROM messaging.messages m WHERE tenant_id=$1 AND account_id=$2",
      [account.scenario.tenantId, account.account.id],
    );
    const value: unknown = result.rows[0]?.value;
    if (typeof value !== 'string') throw new Error('Missing message oracle');
    return createHash('sha256').update(value).digest('hex');
  }
  async stopState(account: HttpAccount): Promise<string[]> {
    const result = await this.fixture.resources.accounts.access.database.admin.query(
      'SELECT state FROM connections.stop_intents WHERE tenant_id=$1 AND account_id=$2 ORDER BY account_generation',
      [account.scenario.tenantId, account.account.id],
    );
    return result.rows.map((row: { state: string }) => row.state);
  }
  disable(account: HttpAccount): Promise<Response> {
    return accountHttp(this.fixture.origin, account, {
      path: '/' + account.account.id + '/lifecycle',
      method: 'POST',
      body: { kind: 'set_enabled', enabled: false, expectedVersion: 0 },
    });
  }
  retry(account: HttpAccount, originalCsrf?: string): Promise<Response> {
    return accountHttp(this.fixture.origin, account, {
      path: '/' + account.account.id + '/stop-retry',
      method: 'POST',
      ...(originalCsrf === undefined
        ? {}
        : { csrf: false, headers: { 'x-csrf-token': originalCsrf } }),
    });
  }
  async cleanup(): Promise<void> {
    const db = this.fixture.resources.accounts.access.database.admin;
    for (const record of this.records) {
      await db.query('DELETE FROM messaging.messages WHERE tenant_id=$1 AND id=ANY($2::uuid[])', [
        record.tenant,
        record.ids,
      ]);
      await db.query('DELETE FROM messaging.conversations WHERE tenant_id=$1 AND id=$2', [
        record.tenant,
        record.conversation,
      ]);
      await db.query('DELETE FROM messaging.subjects WHERE tenant_id=$1 AND id=$2', [
        record.tenant,
        record.subject,
      ]);
      const rows = await db.query<{ count: number }>(
        'SELECT count(*)::int AS count FROM messaging.messages WHERE tenant_id=$1 AND id=ANY($2::uuid[])',
        [record.tenant, record.ids],
      );
      if (rows.rows[0]?.count !== 0) throw new Error('Known messages cleanup failed');
    }
  }
}

export function installStopTrace(
  fixture: ProviderAccountAdministrationFixture,
): () => Promise<void> {
  const app = fixture.app;
  if (!app) throw new Error('Missing application trace target');
  const events: unknown[] = [];
  const executor = app.get(ProviderStopExecutor);
  const permits = app.get(ProviderDispatchPermits);
  const transport = app.get(PrivateProviderStopTransport);
  const lifecycle = app.get(ProviderAccountLifecycleFacade);
  executor.retry = traced('executor', executor.retry.bind(executor), events);
  permits.issue = traced('eligibility', permits.issue.bind(permits), events);
  transport.stop = traced('transport', transport.stop.bind(transport), events);
  lifecycle.finish = traced('finish', lifecycle.finish.bind(lifecycle), events);
  return async () => {
    const directory = new URL(
      '../../../../.cache/messagebox-v4/MB4-045/finish-20261113/remaining/runtime/',
      import.meta.url,
    );
    await mkdir(directory, { recursive: true });
    await writeFile(
      new URL('phase-' + randomUUID() + '.json', directory),
      JSON.stringify(events, null, 2) + '\n',
      { flag: 'wx', mode: 0o600 },
    );
  };
}
function traced<A extends unknown[], R>(
  phase: string,
  work: (...args: A) => Promise<R>,
  events: unknown[],
): (...args: A) => Promise<R> {
  return async (...args: A): Promise<R> => {
    events.push({ phase, state: 'entered' });
    try {
      const result = await work(...args);
      events.push({ phase, state: 'returned' });
      return result;
    } catch (error) {
      const frames =
        error instanceof Error
          ? error.stack
              ?.split('\n')
              .filter((line) => line.trim().startsWith('at ') && line.includes('/src/'))
              .slice(0, 6)
          : [];
      const code =
        error &&
        typeof error === 'object' &&
        'code' in error &&
        typeof error.code === 'string' &&
        /^[A-Z0-9_]+$/.test(error.code)
          ? error.code
          : 'UNSPECIFIED';
      events.push({ phase, state: 'threw', code, frames });
      throw error;
    }
  };
}
