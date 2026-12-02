import { MessageBoxExternalId } from '@app/contracts';
import type { NativeAccountBinding } from '../../src/modules/connections/domain/provider-accounts.js';
import type { Client } from 'pg';
import { openDatabaseFixture } from './database.js';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type {
  MessageBoxOutgoingCommandRequest,
  MessageBoxOutgoingCommandResponse,
} from '@app/contracts';

const counts = z.record(z.string(), z.string());
const projection = z.object({
  messageId: z.uuid(),
  intentId: z.uuid(),
  initialAttemptId: z.uuid(),
  currentAttemptId: z.uuid(),
  subjectId: z.uuid(),
  accountId: z.uuid(),
  conversationId: z.uuid(),
  sessionId: z.uuid(),
  actorId: z.uuid(),
  text: z.string().nullable(),
  attachments: z.array(z.uuid()),
  author: z.unknown(),
  status: z.string(),
  generation: z.number(),
  assignment: z.number(),
  version: z.number(),
  groupId: z.uuid(),
});
export type OutgoingStored = z.infer<typeof projection>;
export type OutgoingScope = Readonly<{ tenantId: string; actorId: string; subjectId: string }>;
const changes = {
  'account-enabled': 'UPDATE connections.accounts SET enabled=$3 WHERE tenant_id=$1 AND id=$2',
  'account-archived': 'UPDATE connections.accounts SET archived=$3 WHERE tenant_id=$1 AND id=$2',
  'account-connected':
    'UPDATE connections.accounts SET native_connected=$3 WHERE tenant_id=$1 AND id=$2',
  'user-enabled': 'UPDATE identity.users SET enabled=$3 WHERE tenant_id=$1 AND id=$2',
  'membership-enabled':
    'UPDATE identity.memberships SET enabled=$3 WHERE tenant_id=$1 AND user_id=$2',
  'requires-ack':
    'UPDATE messaging.subjects SET requires_send_acknowledgement=$3 WHERE tenant_id=$1 AND id=$2',
} as const;
/** Admin SQL observes own state or establishes explicitly labelled synthetic/future outcome facts. */
export class OutgoingNativeState {
  constructor(readonly admin: Client) {}
  async connect(tenantId: string): Promise<void> {
    const selected: unknown = (
      await this.admin.query('SELECT id FROM connections.accounts WHERE tenant_id=$1 ORDER BY id', [
        tenantId,
      ])
    ).rows;
    const ids = z
      .array(z.object({ id: z.uuid() }))
      .min(1)
      .parse(selected);
    const rows = ids.map(({ id }) => {
      const binding: NativeAccountBinding = {
        connectorId: MessageBoxExternalId.parse(randomUUID()),
        companyId: MessageBoxExternalId.parse(tenantId),
        nativeAccountId: MessageBoxExternalId.parse(id),
        credentialRef: randomUUID(),
        profile: 'controlled-fixture',
      };
      return { id, binding };
    });
    const result = await this.admin.query(
      'UPDATE connections.accounts a SET enabled=true,archived=false,native_binding=x.binding,native_connected=true FROM jsonb_to_recordset($2::jsonb) AS x(id uuid,binding jsonb) WHERE a.tenant_id=$1 AND a.id=x.id',
      [tenantId, JSON.stringify(rows)],
    );
    if (result.rowCount !== ids.length) throw new Error('Own account binding setup incomplete');
  }

  async counts(scope: OutgoingScope): Promise<Readonly<Record<string, string>>> {
    const result: Record<string, string> = {};
    for (const table of ['messages', 'outgoing_outbox', 'dialog_commands', 'change_intents']) {
      const row: unknown = (
        await this.admin.query(
          'SELECT count(*)::text AS count FROM messaging.' +
            table +
            ' WHERE tenant_id=$1 AND subject_id=$2',
          [scope.tenantId, scope.subjectId],
        )
      ).rows[0];
      result[table] = z.object({ count: z.string() }).parse(row).count;
    }
    result['send_attempts'] = z
      .object({ count: z.string() })
      .parse(
        (
          await this.admin.query(
            'SELECT count(*)::text AS count FROM messaging.send_attempts a JOIN messaging.messages m ON m.tenant_id=a.tenant_id AND m.id=a.message_id WHERE m.tenant_id=$1 AND m.subject_id=$2',
            [scope.tenantId, scope.subjectId],
          )
        ).rows[0],
      ).count;
    return Object.freeze(counts.parse(result));
  }
  async stored(scope: OutgoingScope, key: string): Promise<OutgoingStored> {
    const row: unknown = (
      await this.admin.query(
        'SELECT m.id AS "messageId",o.intent_id AS "intentId",c.result->>\'initialAttemptId\' AS "initialAttemptId",o.current_attempt_id AS "currentAttemptId",m.subject_id AS "subjectId",m.account_id AS "accountId",m.conversation_id AS "conversationId",m.session_id AS "sessionId",o.actor_user_id AS "actorId",m.text,m.attachment_ids AS attachments,m.author,m.status,o.dialog_generation::float8 AS generation,o.assignment_version::float8 AS assignment,o.subject_version::float8 AS version,o.original_group_id AS "groupId" FROM messaging.dialog_commands c JOIN messaging.messages m ON m.tenant_id=c.tenant_id AND m.id=c.result_id JOIN messaging.outgoing_outbox o ON o.tenant_id=m.tenant_id AND o.message_id=m.id WHERE c.tenant_id=$1 AND c.actor_user_id=$2 AND c.client_key=$3',
        [scope.tenantId, scope.actorId, key],
      )
    ).rows[0];
    return projection.parse(row);
  }
  async independentStored(
    scope: OutgoingScope,
    key: string,
  ): Promise<Readonly<{ pid: number; stored: OutgoingStored }>> {
    const fixture = await openDatabaseFixture('generated');
    try {
      const result = await fixture.admin.query('SELECT pg_backend_pid() AS pid');
      const pid = z.object({ pid: z.int().positive() }).parse(result.rows[0]).pid;
      return { pid, stored: await new OutgoingNativeState(fixture.admin).stored(scope, key) };
    } finally {
      await fixture.close();
    }
  }
  /** Synthetic current-role setup only; this is not evidence of an owning role HTTP API. */
  async role(tenantId: string, userId: string, role: 'tenant_admin' | 'manager'): Promise<void> {
    const result = await this.admin.query(
      "UPDATE identity.memberships SET role=$3,has_owner_grant=false WHERE tenant_id=$1 AND user_id=$2 AND EXISTS(SELECT 1 FROM identity.memberships other WHERE other.tenant_id=$1 AND other.user_id<>$2 AND other.role='tenant_admin' AND other.enabled)",
      [tenantId, userId, role],
    );
    if (result.rowCount !== 1)
      throw new Error('Role fixture requires a different active tenant administrator');
  }
  async outcome(
    scope: OutgoingScope,
    result: MessageBoxOutgoingCommandResponse,
    status: MessageBoxOutgoingCommandResponse['status'],
  ): Promise<void> {
    await this.admin.query('UPDATE messaging.messages SET status=$3 WHERE tenant_id=$1 AND id=$2', [
      scope.tenantId,
      result.message_id,
      status,
    ]);
  }
  async nextAttempt(
    scope: OutgoingScope,
    result: MessageBoxOutgoingCommandResponse,
  ): Promise<string> {
    const id = randomUUID();
    await this.admin.query(
      "INSERT INTO messaging.send_attempts(id,tenant_id,message_id,provider_key,status) VALUES($1,$2,$3,$4,'sending')",
      [id, scope.tenantId, result.message_id, randomUUID()],
    );
    await this.admin.query(
      'UPDATE messaging.outgoing_outbox SET current_attempt_id=$3 WHERE tenant_id=$1 AND message_id=$2',
      [scope.tenantId, result.message_id, id],
    );
    await this.outcome(scope, result, 'sending');
    return id;
  }
  async missingMessage(
    scope: OutgoingScope,
    result: MessageBoxOutgoingCommandResponse,
  ): Promise<void> {
    await this.admin.query(
      'DELETE FROM messaging.outgoing_outbox WHERE tenant_id=$1 AND message_id=$2',
      [scope.tenantId, result.message_id],
    );
    await this.admin.query(
      'DELETE FROM messaging.send_attempts WHERE tenant_id=$1 AND message_id=$2',
      [scope.tenantId, result.message_id],
    );
    await this.admin.query('DELETE FROM messaging.messages WHERE tenant_id=$1 AND id=$2', [
      scope.tenantId,
      result.message_id,
    ]);
  }
  async setting(
    input: Readonly<{ kind: keyof typeof changes; tenantId: string; id: string; value: boolean }>,
  ): Promise<void> {
    const result = await this.admin.query(changes[input.kind], [
      input.tenantId,
      input.id,
      input.value,
    ]);
    if (result.rowCount !== 1) throw new Error('Outgoing fixture setting target mismatch');
  }
  async archive(tenantId: string, subjectId: string, archived: boolean): Promise<void> {
    await this.admin.query(
      'UPDATE messaging.subjects SET archived_at=CASE WHEN $3 THEN clock_timestamp() ELSE NULL END WHERE tenant_id=$1 AND id=$2',
      [tenantId, subjectId, archived],
    );
  }
  async cutoff(tenantId: string, accountId: string, value: string): Promise<void> {
    await this.admin.query(
      'UPDATE connections.accounts SET accept_messages_after=$3::timestamptz WHERE tenant_id=$1 AND id=$2',
      [tenantId, accountId, value],
    );
  }
  async workspace(tenantId: string, active: boolean): Promise<void> {
    await this.admin.query('UPDATE workspaces.workspaces SET state=$2 WHERE id=$1', [
      tenantId,
      active ? 'active' : 'suspended',
    ]);
  }
  async moveRoute(tenantId: string, conversationId: string, subjectId: string): Promise<void> {
    await this.admin.query(
      'UPDATE messaging.conversations SET subject_id=$3 WHERE tenant_id=$1 AND id=$2',
      [tenantId, conversationId, subjectId],
    );
  }
  async held(
    event: Readonly<{ pid: number; first: number; second: number }>,
  ): Promise<readonly unknown[]> {
    const rows = (
      await this.admin.query(
        "SELECT pid,mode,granted FROM pg_locks WHERE locktype='advisory' AND pid=$1 AND classid=$2::oid AND objid=($3::bigint & 4294967295)::oid AND granted",
        [event.pid, event.first, event.second],
      )
    ).rows;
    return z
      .array(
        z.strictObject({ pid: z.int().positive(), mode: z.string(), granted: z.literal(true) }),
      )
      .min(1)
      .parse(rows);
  }
  scope(
    tenantId: string,
    actorId: string,
    command: MessageBoxOutgoingCommandRequest,
  ): OutgoingScope {
    return { tenantId, actorId, subjectId: command.subject_id };
  }
}
