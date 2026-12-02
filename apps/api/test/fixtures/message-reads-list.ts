import { PostgresDialogListReader } from '../../src/modules/messaging/infrastructure/dialog-list-adapter.js';
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { MessageBoxDialogListResponse, MessageBoxHistoryResponse } from '@app/contracts';
import { PostgresHistoryAccounts } from '../../src/modules/connections/infrastructure/history-accounts.adapter.js';
import type { TransactionScope } from '../../src/platform/database/transaction-scope.js';
import type { PolicyScenario } from './user-group-policy.js';
import type { MessageReadsFixture, ReadCase } from './message-reads-fixture.js';
import { historyCutoff, historyStamp } from './history-seed.js';
export class ReadListFixture {
  constructor(readonly f: MessageReadsFixture) {}
  async case(): Promise<ReadCase> {
    const c = await this.f.case();
    await this.rename(c.subject.id, 'list-' + c.subject.id);
    return c;
  }
  async rename(id: string, name: string): Promise<void> {
    await this.f.access.database.admin.query(
      'UPDATE messaging.subjects SET display_name=$3 WHERE tenant_id=$1 AND id=$2',
      [this.f.owner.tenantId, id, name],
    );
  }
  get(query: Record<string, string> = {}, who = this.f.owner): Promise<Response> {
    return fetch(this.f.client.base + '/api/v1/subjects?' + new URLSearchParams(query).toString(), {
      headers: this.f.http.headers(who),
      signal: AbortSignal.timeout(15000),
    });
  }
  async page(query: Record<string, string> = {}): Promise<MessageBoxDialogListResponse> {
    const response = await this.get(query);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const result = MessageBoxDialogListResponse.parse(await response.json());
    this.f.observations.push({ kind: 'list-page', query, result });
    return result;
  }
  async row(c: ReadCase): Promise<MessageBoxDialogListResponse['items'][number]> {
    const page = await this.page({ q: 'list-' + c.subject.id });
    expect(page.items).toHaveLength(1);
    const row = page.items[0];
    if (!row) throw new Error('Missing actual list row');
    return row;
  }
  async timeline(c: ReadCase): Promise<MessageBoxHistoryResponse> {
    const response = await fetch(
      this.f.client.base + '/api/v1/subjects/' + c.subject.id + '/history',
      {
        headers: this.f.http.headers(),
        signal: AbortSignal.timeout(15000),
      },
    );
    expect(response.status).toBe(200);
    return MessageBoxHistoryResponse.parse(await response.json());
  }
  async cutoff(c: ReadCase, value: string | null, index = 0): Promise<void> {
    const id = this.f.seedState.route(c.subject, index).accountId;
    expect(
      (
        await this.f.access.database.admin.query(
          'UPDATE connections.accounts SET accept_messages_after=$3::timestamptz WHERE tenant_id=$1 AND id=$2',
          [this.f.owner.tenantId, id, value],
        )
      ).rowCount,
    ).toBe(1);
  }
  async archive(c: ReadCase): Promise<void> {
    expect(
      (
        await this.f.access.database.admin.query(
          'UPDATE messaging.subjects SET archived_at=now() WHERE tenant_id=$1 AND id=$2',
          [this.f.owner.tenantId, c.subject.id],
        )
      ).rowCount,
    ).toBe(1);
  }
  async pages(count = 51): Promise<{ query: string; ids: string[] }> {
    const query = 'pages-' + randomUUID(),
      ids: string[] = [];
    for (let i = 0; i < count; i++) {
      const subject = await this.f.seedState.subject(this.f.owner);
      await this.rename(subject.id, query);
      await this.f.seedState.message(this.f.owner, subject);
      ids.push(subject.id);
    }
    return { query, ids };
  }
  async wide(): Promise<{ id: string; query: string; accountIds: string[] }> {
    const id = randomUUID(),
      query = 'wide-' + id,
      tenant = this.f.owner.tenantId;
    const rows = Array.from({ length: 130 }, () => ({
      account: randomUUID(),
      conversation: randomUUID(),
      message: randomUUID(),
    }));
    const admin = this.f.access.database.admin,
      data = JSON.stringify(rows);
    await admin.query(
      `INSERT INTO connections.accounts(id,tenant_id,provider,name,enabled,archived,config_version,
        account_generation,accept_messages_after)
       SELECT account,$1,'telegram','Wide list fixture',true,false,0,0,$3::timestamptz
       FROM jsonb_to_recordset($2::jsonb) AS x(account uuid)`,
      [tenant, data, historyCutoff],
    );
    await admin.query(
      `INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id,dialog_generation)
       VALUES($1,$2,'conversation',$3,$4,7)`,
      [id, tenant, query, this.f.seedState.group(this.f.owner)],
    );
    await admin.query(
      `INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind)
       SELECT conversation,$1,$3,account,conversation::text,
        jsonb_build_object('messenger','telegram','external_peer_id',conversation::text,
          'username',null,'phone',null),'direct'
       FROM jsonb_to_recordset($2::jsonb) AS x(account uuid,conversation uuid)`,
      [tenant, data, id],
    );
    await admin.query(
      `INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,
        history_group_id,direction,source,author,occurred_at)
       SELECT message,$1,$3,conversation,account,$4,'inbound','history',
        '{"kind":"peer","user_id":null,"display_name":"Wide fixture"}'::jsonb,$5::timestamptz
       FROM jsonb_to_recordset($2::jsonb) AS x(account uuid,conversation uuid,message uuid)`,
      [tenant, data, id, this.f.seedState.group(this.f.owner), historyStamp],
    );
    return { id, query, accountIds: rows.map((x) => x.account) };
  }

  async foreign(): Promise<PolicyScenario> {
    const auth = await this.f.access.seed({
      role: 'manager',
      actorOwner: false,
      targetOwner: false,
    });
    this.f.tenants.push(auth.tenantId);
    const seed = await this.f.policy.seed(auth, { actorRole: 'manager', accounts: 1 });
    await this.f.seedState.configureAccounts(seed);
    return { ...seed, csrf: '' };
  }
  async scope<T>(
    mode: 'shared' | 'exclusive',
    work: (scope: TransactionScope, proof: object) => Promise<T>,
    accounts: readonly string[] = [],
  ): Promise<T> {
    const s = this.f.access.services,
      proof = await s.authentication.verifyCookie(this.f.owner.cookie.replace(/^mb_session=/u, ''));
    const tenantId = this.f.owner.tenantId;
    return s.runner.run(
      {
        admission: proof,
        operationId: randomUUID(),
        locks: [
          { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode },
          ...accounts.map((id) => ({
            rank: 20 as const,
            namespace: 'connections-account',
            tenantId,
            resourceId: id,
            mode: 'shared' as const,
          })),
        ],
      },
      (scope) => work(scope, proof),
    );
  }
  async ownerFences(accountId: string): Promise<void> {
    const s = this.f.access.services,
      owner = new PostgresHistoryAccounts(s.runner, s.database);
    const input = { accountIds: [accountId] };
    await expect(
      this.scope('shared', (scope) => owner.readUnreadSnapshot(scope, input)),
    ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    await this.scope('shared', async (scope, proof) => {
      const context = await s.facade.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
      const plan = await s.read.create(scope, context);
      const reader = new PostgresDialogListReader(s.runner, s.database, s.read, owner);
      await expect(
        reader.snapshot(scope, plan, { mode: 'all', groupIds: [], accountId: null, q: '' }),
      ).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
    });
    await this.scope('exclusive', async (scope) => {
      expect((await owner.readUnreadSnapshot(scope, input)).map((x) => x.accountId)).toEqual([
        accountId,
      ]);
      await expect(owner.read(scope, input)).rejects.toMatchObject({
        code: 'DEPENDENCY_UNAVAILABLE',
      });
    });
    expect(
      (await this.scope('shared', (scope) => owner.read(scope, input), [accountId])).map(
        (x) => x.accountId,
      ),
    ).toEqual([accountId]);
  }
}
