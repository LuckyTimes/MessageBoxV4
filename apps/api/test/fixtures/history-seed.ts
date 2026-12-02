import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { z } from 'zod';
import type { MessageBoxHistoryMessage } from '@app/contracts';
import type { PolicyScenario } from './user-group-policy.js';
import type { PolicySeed } from './user-group-policy-state.js';

export const historyCutoff = '2026-11-09T00:00:00.000000+00:00';
export const historyStamp = '2026-11-09T12:00:00.123456+00:00';
export interface HistoryRoute {
  readonly id: string;
  readonly accountId: string;
  readonly provider: 'telegram' | 'whatsapp' | 'max';
}
export interface HistorySubject {
  readonly id: string;
  readonly groupId: string | null;
  readonly generation: number;
  readonly routes: readonly HistoryRoute[];
}
interface SubjectInput {
  readonly kind?: 'contact' | 'conversation';
  readonly groupId?: string | null;
  readonly accountIds?: readonly string[];
  readonly conversationKind?: 'direct' | 'group' | 'channel' | 'unknown';
}
export interface HistoryMessageInput {
  readonly id?: string;
  readonly routeIndex?: number;
  readonly sessionId?: string | null;
  readonly historyGroupId?: string | null;
  readonly occurredAt?: string;
  readonly externalId?: string | null;
  readonly direction?: 'inbound' | 'outbound';
  readonly source?: string;
  readonly author?: unknown;
  readonly sender?: unknown;
  readonly content?: unknown;
  readonly text?: string | null;
  readonly status?: MessageBoxHistoryMessage['status'];
}
interface SessionInput {
  readonly id?: string;
  readonly groupId?: string;
  readonly ownerId?: string;
  readonly startedBy?: string | null;
  readonly endedBy?: string | null;
  readonly startedAt?: string;
  readonly endedAt?: string | null;
  readonly closeReason?: string | null;
}
function reference(ids: readonly string[], index: number): string {
  const id = ids[index];
  if (id === undefined) throw new Error('Actual synthetic reference missing');
  return id;
}
function messageValues(subject: HistorySubject, input: HistoryMessageInput) {
  return {
    routeIndex: 0,
    sessionId: null,
    historyGroupId: subject.groupId,
    occurredAt: historyStamp,
    externalId: null,
    direction: 'inbound' as const,
    source: 'history',
    author: { kind: 'peer', user_id: null, display_name: 'Stored peer' },
    sender: null,
    content: null,
    text: 'Synthetic history message',
    status: null,
    ...input,
    id: input.id ?? randomUUID(),
  };
}
export class HistorySeed {
  constructor(readonly admin: Client) {}
  group(s: PolicyScenario, index = 0): string {
    return reference(s.groupIds, index);
  }
  account(s: PolicyScenario, index = 0): string {
    return reference(s.accountIds, index);
  }
  route(subject: HistorySubject, index = 0): HistoryRoute {
    const route = subject.routes[index];
    if (route === undefined) throw new Error('Actual conversation route missing');
    return route;
  }
  async configureAccounts(s: PolicySeed): Promise<void> {
    const providers = ['telegram', 'whatsapp', 'max'] as const;
    const rows = s.accountIds.map((id, index) => {
      const provider = providers[index % providers.length];
      if (provider === undefined) throw new Error('Missing known provider');
      return { id, provider, name: 'History ' + provider };
    });
    await this.admin.query(
      'UPDATE connections.accounts a SET provider=x.provider,name=x.name,accept_messages_after=$3::timestamptz FROM jsonb_to_recordset($2::jsonb) AS x(id uuid,provider text,name text) WHERE a.tenant_id=$1 AND a.id=x.id',
      [s.tenantId, JSON.stringify(rows), historyCutoff],
    );
  }
  async subject(s: PolicyScenario, input: SubjectInput = {}): Promise<HistorySubject> {
    const id = randomUUID();
    const groupId = input.groupId === undefined ? this.group(s) : input.groupId;
    const kind = input.kind ?? 'contact';
    await this.admin.query(
      'INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id,dialog_generation) VALUES($1,$2,$3,$4,$5,7)',
      [id, s.tenantId, kind, 'Synthetic history subject', groupId],
    );
    if (kind === 'contact')
      await this.admin.query(
        'INSERT INTO messaging.contacts(id,tenant_id,phones) VALUES($1,$2,$3::jsonb)',
        [id, s.tenantId, '[]'],
      );
    const routes: HistoryRoute[] = [];
    for (const accountId of input.accountIds ?? [this.account(s)]) {
      const row: unknown = (
        await this.admin.query(
          'SELECT provider FROM connections.accounts WHERE tenant_id=$1 AND id=$2',
          [s.tenantId, accountId],
        )
      ).rows[0];
      const provider = z
        .object({ provider: z.enum(['telegram', 'whatsapp', 'max']) })
        .parse(row).provider;
      const route = { id: randomUUID(), accountId, provider };
      await this.admin.query(
        'INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,$5,$6::jsonb,$7)',
        [
          route.id,
          s.tenantId,
          id,
          accountId,
          route.id,
          JSON.stringify({
            messenger: provider,
            external_peer_id: route.id,
            username: null,
            phone: null,
          }),
          input.conversationKind ?? 'direct',
        ],
      );
      routes.push(Object.freeze(route));
    }
    return Object.freeze({ id, groupId, generation: 7, routes: Object.freeze(routes) });
  }
  async session(
    s: PolicyScenario,
    subject: HistorySubject,
    input: SessionInput = {},
  ): Promise<string> {
    const id = input.id ?? randomUUID();
    const group = input.groupId ?? subject.groupId;
    if (group === null) throw new Error('Responsibility needs an actual historical group');
    const row = {
      ownerId: s.actorId,
      startedBy: s.actorId,
      endedBy: s.actorId,
      startedAt: historyStamp,
      endedAt: historyStamp,
      closeReason: 'closed',
      ...input,
    };
    await this.admin.query(
      'INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,group_id,started_at,ended_at,started_by_user_id,ended_by_user_id,close_reason) VALUES($1,$2,$3,$4,$5,$6::timestamptz,$7::timestamptz,$8,$9,$10)',
      [
        id,
        s.tenantId,
        subject.id,
        row.ownerId,
        group,
        row.startedAt,
        row.endedAt,
        row.startedBy,
        row.endedAt === null ? null : row.endedBy,
        row.endedAt === null ? null : row.closeReason,
      ],
    );
    return id;
  }
  async message(
    s: PolicyScenario,
    subject: HistorySubject,
    input: HistoryMessageInput = {},
  ): Promise<string> {
    const row = messageValues(subject, input);
    const route = this.route(subject, row.routeIndex);
    await this.admin.query(
      'INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,session_id,history_group_id,occurred_at,external_id,direction,source,author,sender,content,text,status) VALUES($1,$2,$3,$4,$5,$6,$7,$8::timestamptz,$9,$10,$11,$12::jsonb,$13::jsonb,$14::jsonb,$15,$16)',
      [
        row.id,
        s.tenantId,
        subject.id,
        route.id,
        route.accountId,
        row.sessionId,
        row.historyGroupId,
        row.occurredAt,
        row.externalId,
        row.direction,
        row.source,
        JSON.stringify(row.author),
        JSON.stringify(row.sender),
        JSON.stringify(row.content),
        row.text,
        row.status,
      ],
    );
    return row.id;
  }
  async actorName(s: PolicyScenario, id: string): Promise<string> {
    const row: unknown = (
      await this.admin.query('SELECT name FROM identity.users WHERE tenant_id=$1 AND id=$2', [
        s.tenantId,
        id,
      ])
    ).rows[0];
    return z.object({ name: z.string() }).parse(row).name;
  }
}
