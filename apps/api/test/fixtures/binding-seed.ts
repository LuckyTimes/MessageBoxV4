import { randomUUID } from 'node:crypto';
import type { Client } from 'pg';
import { z } from 'zod';
import type { UserPolicyHttp } from './user-group-policy-http.js';
import type { PolicyScenario } from './user-group-policy.js';

export interface BindingSubject {
  readonly id: string;
  readonly conversationId: string;
  readonly accountId: string;
  readonly groupId: string | null;
  readonly version: number;
  readonly assignmentVersion: number;
  readonly generation: number;
}
interface SubjectOptions {
  readonly kind?: 'contact' | 'conversation';
  readonly groupId?: string | null;
  readonly accountId?: string;
  readonly externalId?: string;
}
export class BindingSeed {
  constructor(
    readonly admin: Client,
    private readonly http: UserPolicyHttp,
  ) {}
  async subject(s: PolicyScenario, input: SubjectOptions = {}): Promise<BindingSubject> {
    const id = randomUUID(),
      conversationId = randomUUID();
    const groupId = input.groupId === undefined ? s.groupIds[0] : input.groupId;
    const accountId = input.accountId ?? s.accountIds[0],
      kind = input.kind ?? 'conversation';
    if (groupId === undefined || accountId === undefined)
      throw new Error('Missing actual seed references');
    await this.admin.query(
      'INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id,dialog_generation) VALUES($1,$2,$3,$4,$5,7)',
      [id, s.tenantId, kind, 'Binding synthetic ' + id, groupId],
    );
    if (kind === 'contact')
      await this.admin.query(
        "INSERT INTO messaging.contacts(id,tenant_id,phones) VALUES($1,$2,'[]'::jsonb)",
        [id, s.tenantId],
      );
    await this.admin.query(
      "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,$5,$6::jsonb,'direct')",
      [
        conversationId,
        s.tenantId,
        id,
        accountId,
        input.externalId ?? conversationId,
        JSON.stringify({
          messenger: 'telegram',
          external_peer_id: conversationId,
          username: null,
          phone: null,
        }),
      ],
    );
    return {
      id,
      conversationId,
      accountId,
      groupId,
      version: 0,
      assignmentVersion: 0,
      generation: 7,
    };
  }
  async responsibility(
    s: PolicyScenario,
    subject: BindingSubject,
    input: Readonly<{ owner?: string; group?: string; ended?: boolean }> = {},
  ): Promise<string> {
    const id = randomUUID(),
      group = input.group ?? subject.groupId;
    if (group === null) throw new Error('Actual responsibility requires group');
    await this.admin.query(
      "INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,started_by_user_id,group_id,ended_at,ended_by_user_id,close_reason) VALUES($1,$2,$3,$4,$4,$5,CASE WHEN $6 THEN now() ELSE NULL END,CASE WHEN $6 THEN $4::uuid ELSE NULL END,CASE WHEN $6 THEN 'closed' ELSE NULL END)",
      [id, s.tenantId, subject.id, input.owner ?? s.actorId, group, input.ended ?? false],
    );
    return id;
  }
  async message(
    s: PolicyScenario,
    subject: BindingSubject,
    input: Readonly<{
      sessionId?: string | null;
      groupId?: string | null;
      attachment?: boolean;
      externalId?: string;
    }> = {},
  ): Promise<Readonly<{ id: string; attachmentIds: readonly string[] }>> {
    const id = randomUUID();
    await this.admin.query(
      "INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,external_id,session_id,history_group_id,direction,source,author,text,attachment_ids) VALUES($1,$2,$3,$4,$5,$6,$7,$8,'inbound','history',$9::jsonb,'Binding canonical content','{}'::uuid[])",
      [
        id,
        s.tenantId,
        subject.id,
        subject.conversationId,
        subject.accountId,
        input.externalId ?? id,
        input.sessionId ?? null,
        input.groupId ?? null,
        JSON.stringify({ kind: 'external', original_id: id, display_name: 'Synthetic author' }),
      ],
    );
    const attachmentIds = input.attachment
      ? z
          .object({
            type: z.literal('attachment'),
            status: z.literal('found'),
            attachmentIds: z.array(z.uuid()),
          })
          .parse(
            await this.http.attachment(s, {
              subjectId: subject.id,
              messageId: id,
              kinds: ['document'],
            }),
          ).attachmentIds
      : [];
    return { id, attachmentIds };
  }
}
