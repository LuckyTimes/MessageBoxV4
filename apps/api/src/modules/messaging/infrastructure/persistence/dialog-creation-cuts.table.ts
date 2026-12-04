import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  jsonb,
  pgPolicy,
  pgSchema,
  primaryKey,
  uuid,
} from 'drizzle-orm/pg-core';
import type { CapturedCut } from '../../application/inbound-creation.repository.js';
import { conversations as c } from './conversations.table.js';
import { subjects as s } from './subjects.table.js';
import { dialogCommands as command } from './dialog-commands.table.js';
import { dialogPurgeBoundaries as b, dialogPurgeRoutes as routes } from './dialog-purge-state.js';

const tenant = sql`nullif(current_setting('messagebox.tenant_id', true), '')::uuid`;
export const committedTelegramRoute = sql`${c.identity}->>'messenger'='telegram' and ${c.identity}->>'external_peer_id'=${c.externalId}
          and ${command.result}->>'kind'='purge' and ${command.result}->>'boundaryId'=${b.id}::text
          and ${command.result}->>'subjectId'=${s.id}::text
          and ${command.result}->>'dialogGeneration'=${b.dialogGeneration}::text
          and ${command.result}->>'subjectVersion'=${b.subjectVersion}::text
          and not exists(select 1 from ${b} newer where newer.tenant_id=${s.tenantId}
            and newer.subject_id=${s.id} and newer.dialog_generation>${b.dialogGeneration})`;
export const dialogCreationCuts = pgSchema('messaging')
  .table(
    'dialog_creation_cuts',
    {
      tenantId: uuid('tenant_id').notNull(),
      boundaryId: uuid('boundary_id').notNull(),
      accountId: uuid('account_id').notNull(),
      conversationId: uuid('conversation_id').notNull(),
      binding: jsonb('binding').$type<CapturedCut['binding']>().notNull(),
      cut: jsonb('cut').$type<CapturedCut['cut']>().notNull(),
    },
    (t) => [
      primaryKey({
        name: 'dialog_creation_cuts_pk',
        columns: [t.tenantId, t.boundaryId, t.accountId, t.conversationId],
      }),
      foreignKey({
        name: 'dialog_creation_cuts_route_fk',
        columns: [t.tenantId, t.boundaryId, t.accountId, t.conversationId],
        foreignColumns: [
          routes.tenantId,
          routes.boundaryId,
          routes.accountId,
          routes.conversationId,
        ],
      }).onDelete('restrict'),
      check(
        'dialog_creation_cuts_binding_valid',
        sql`(
    ${t.binding}#>>'{origin,provider}'='telegram' and ${t.binding}#>>'{origin,tenantId}'=${t.tenantId}::text
    and ${t.binding}#>>'{origin,accountId}'=${t.accountId}::text
    and ${t.binding}#>>'{route,boundaryId}'=${t.boundaryId}::text
    and ${t.binding}#>>'{route,conversationId}'=${t.conversationId}::text
    and ${t.binding}#>>'{route,tenantId}'=${t.tenantId}::text and ${t.binding}#>>'{route,accountId}'=${t.accountId}::text
    and length(${t.binding}->>'runtimeEpoch')>0 and length(${t.binding}->>'sourceId')>0
    and length(${t.cut}->>'stream')>0 and length(${t.cut}->>'id')>0
    and jsonb_typeof(${t.cut}->'pts')='number' and (${t.cut}->>'pts')::bigint>=0) is true`,
      ),
      pgPolicy('dialog_creation_cuts_select', {
        for: 'select',
        using: sql`${t.tenantId}=${tenant}`,
      }),
      pgPolicy('dialog_creation_cuts_insert', {
        for: 'insert',
        withCheck: sql`${t.tenantId}=${tenant} and exists (
          select 1 from ${b} join ${s} on ${s.tenantId}=${b.tenantId} and ${s.id}=${b.subjectId}
          join ${c} on ${c.tenantId}=${s.tenantId} and ${c.subjectId}=${s.id}
          join ${command} on ${command.tenantId}=${s.tenantId} and ${command.subjectId}=${s.id}
            and ${command.resultId}=${b.id} and ${command.operation}='purge'
          where ${b.tenantId}=${t.tenantId} and ${b.id}=${t.boundaryId} and ${c.kind}='direct'
            and ${c.id}=${t.conversationId} and ${c.accountId}=${t.accountId}
            and ${c.externalId}=${t.binding}#>>'{route,peerId}'
            and ${s.id}::text=${t.binding}#>>'{route,subjectId}' and ${b.dialogGeneration}::text=${t.binding}#>>'{route,dialogGeneration}'
            and ((${s.archivedAt} is not null and ${s.dialogGeneration}=${b.dialogGeneration})
              or (${s.archivedAt} is null and ${s.dialogGeneration}=${b.dialogGeneration}+1))
            and ${committedTelegramRoute})`,
      }),
    ],
  )
  .enableRLS();
