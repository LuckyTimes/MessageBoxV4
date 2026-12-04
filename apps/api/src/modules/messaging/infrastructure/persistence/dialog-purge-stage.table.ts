import { sql } from 'drizzle-orm';
import { pgPolicy } from 'drizzle-orm/pg-core';
import { subjects as s } from './subjects.table.js';
import { messages as m } from './messages.table.js';
import { callHistories as h } from './call-history.table.js';
import { dialogPurgeBoundaries as b, dialogPurgeTombstones as t } from './dialog-purge-state.js';
import { activeRoute, stagedBoundary } from './dialog-purge-dispatch.table.js';

export const purgeBoundaryStage = pgPolicy('dialog_purge_boundary_stage', {
  as: 'restrictive',
  for: 'insert',
  to: 'mb4_runtime',
  withCheck: sql`${b.id}=${stagedBoundary} and exists (select 1 from ${s} where ${s.tenantId}=${b.tenantId}
    and ${s.id}=${b.subjectId} and ${s.archivedAt} is not null and ${s.version}=${b.subjectVersion}
    and ${s.dialogGeneration}=${b.dialogGeneration})`,
}).link(b);

export const purgeIdentityStage = pgPolicy('dialog_purge_identity_stage', {
  as: 'restrictive',
  for: 'insert',
  to: 'mb4_runtime',
  withCheck: sql`${t.boundaryId}=${stagedBoundary} and exists (${activeRoute(t.accountId, t.conversationId)})
    and ((${t.kind}='message' and exists (select 1 from ${m} join ${b} on ${b.id}=${t.boundaryId}
      and ${b.tenantId}=${m.tenantId} and ${b.subjectId}=${m.subjectId}
      where ${m.tenantId}=${t.tenantId} and ${m.accountId}=${t.accountId} and ${m.conversationId}=${t.conversationId}
      and ${m.id}=${t.identityId} and ${m.externalId} is not distinct from ${t.externalId}))
    or (${t.kind}='call' and exists (select 1 from ${h} join ${b} on ${b.id}=${t.boundaryId}
      and ${b.tenantId}=${h.tenantId} and ${b.subjectId}=${h.subjectId}
      where ${h.tenantId}=${t.tenantId} and ${h.accountId}=${t.accountId} and ${h.conversationId}=${t.conversationId}
      and ${h.nativeGeneration}=${t.nativeGeneration} and ${h.callId}=${t.identityId})))`,
}).link(t);
