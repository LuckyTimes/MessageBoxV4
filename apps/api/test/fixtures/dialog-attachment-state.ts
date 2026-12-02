import { randomUUID } from 'node:crypto';
import type { UserGroupPolicyFixture, PolicyScenario } from './user-group-policy.js';
export interface AttachmentMessage {
  readonly subjectId: string;
  readonly messageId: string;
  readonly conversationId: string;
  readonly accountId: string;
}
export class DialogAttachmentState {
  readonly tenants = new Set<string>();
  constructor(readonly base: UserGroupPolicyFixture) {}
  async seed(): Promise<PolicyScenario> {
    const s = await this.base.seed({ actorRole: 'manager' });
    this.tenants.add(s.tenantId);
    const updated = await this.base.access.database.admin.query(
      'UPDATE connections.accounts SET accept_messages_after=$3 WHERE tenant_id=$1 AND id=$2',
      [s.tenantId, this.base.account(s), '2019-12-31T00:00:00Z'],
    );
    if (updated.rowCount !== 1) throw new Error('Attachment fixture account is missing');
    return s;
  }
  async subject(s: PolicyScenario, name = 'Attachment synthetic'): Promise<string> {
    const id = randomUUID();
    await this.base.access.database.admin.query(
      "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id,dialog_generation) VALUES($1,$2,'contact',$3,$4,7)",
      [id, s.tenantId, name, this.base.group(s)],
    );
    await this.base.access.database.admin.query(
      "INSERT INTO messaging.contacts(id,tenant_id,phones) VALUES($1,$2,'[]'::jsonb)",
      [id, s.tenantId],
    );
    return id;
  }
  async message(
    s: PolicyScenario,
    subjectId: string,
    input: Readonly<{
      hidden?: boolean;
      text?: string | null;
      occurredAt?: string;
      content?: unknown;
      conversation?: AttachmentMessage;
    }> = {},
  ): Promise<AttachmentMessage> {
    const { conversationId, accountId } = await this.conversation(s, subjectId, input.conversation);
    const messageId = randomUUID();
    await this.base.access.database.admin.query(
      "INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,history_group_id,direction,source,author,text,occurred_at,content) VALUES($1,$2,$3,$4,$5,$6,'inbound','history','{}'::jsonb,$7,$8,$9::jsonb)",
      [
        messageId,
        s.tenantId,
        subjectId,
        conversationId,
        accountId,
        this.base.group(s, input.hidden ? 1 : 0),
        input.text === undefined ? 'Visible caption' : input.text,
        input.occurredAt ?? '2020-01-01T00:00:00.900000Z',
        JSON.stringify(input.content ?? null),
      ],
    );
    return { subjectId, messageId, conversationId, accountId };
  }
  private async conversation(
    s: PolicyScenario,
    subjectId: string,
    known: AttachmentMessage | undefined,
  ): Promise<Readonly<{ conversationId: string; accountId: string }>> {
    if (known !== undefined) return known;
    const conversationId = randomUUID(),
      accountId = this.base.account(s);
    await this.base.access.database.admin.query(
      "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,$5,$6::jsonb,'direct')",
      [
        conversationId,
        s.tenantId,
        subjectId,
        accountId,
        'AttachmentPeer-' + conversationId,
        JSON.stringify({
          messenger: 'telegram',
          external_peer_id: conversationId,
          username: null,
          phone: null,
        }),
      ],
    );
    return { conversationId, accountId };
  }
  async page(s: PolicyScenario): Promise<AttachmentMessage> {
    const subjectId = await this.subject(s);
    const message = await this.message(s, subjectId);
    for (let index = 0; index < 50; index += 1) await this.subject(s, 'Empty ' + index.toString());
    return message;
  }
  async snapshot(s: PolicyScenario): Promise<unknown> {
    const result = await this.base.access.database.admin.query(
      "SELECT (SELECT md5(coalesce(jsonb_agg(to_jsonb(a) ORDER BY a.id)::text,'')) FROM media.attachments a WHERE a.tenant_id=$1) AS media,(SELECT md5(coalesce(jsonb_agg(to_jsonb(m) ORDER BY m.id)::text,'')) FROM messaging.messages m WHERE m.tenant_id=$1) AS messages",
      [s.tenantId],
    );
    return result.rows[0];
  }
  async records(s: PolicyScenario): Promise<readonly Record<string, unknown>[]> {
    return (
      await this.base.access.database.admin.query<Record<string, unknown>>(
        'SELECT id,subject_id,message_id,conversation_id,account_id,dialog_generation::text,kind FROM media.attachments WHERE tenant_id=$1 ORDER BY id',
        [s.tenantId],
      )
    ).rows;
  }
  async cleanup(): Promise<Readonly<{ ownTenantIds: string[]; remaining: number }>> {
    const ids = [...this.tenants],
      admin = this.base.access.database.admin;
    await admin.query('DELETE FROM media.attachments WHERE tenant_id=ANY($1::uuid[])', [ids]);
    await admin.query('DELETE FROM messaging.messages WHERE tenant_id=ANY($1::uuid[])', [ids]);
    await admin.query('DELETE FROM messaging.conversations WHERE tenant_id=ANY($1::uuid[])', [ids]);
    await admin.query('DELETE FROM messaging.contacts WHERE tenant_id=ANY($1::uuid[])', [ids]);
    await admin.query('DELETE FROM messaging.subjects WHERE tenant_id=ANY($1::uuid[])', [ids]);
    const result = await admin.query<{ remaining: number }>(
      'SELECT (SELECT count(*) FROM media.attachments WHERE tenant_id=ANY($1::uuid[]))::int+(SELECT count(*) FROM messaging.messages WHERE tenant_id=ANY($1::uuid[]))::int+(SELECT count(*) FROM messaging.subjects WHERE tenant_id=ANY($1::uuid[]))::int AS remaining',
      [ids],
    );
    const remaining = result.rows[0]?.remaining;
    if (remaining === undefined || remaining !== 0)
      throw new Error('Own attachment fixture residue');
    return { ownTenantIds: ids, remaining };
  }
}
