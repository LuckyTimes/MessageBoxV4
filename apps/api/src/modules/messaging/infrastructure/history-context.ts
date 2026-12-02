import { Injectable } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import {
  HistoryCursorUnavailableError,
  HistoryContextFactory,
  type HistoryContextInput,
  type HistoryAuthorityFacts,
  type HistoryCursorContext,
} from '../application/history.js';

const counter = z.int().nonnegative().max(Number.MAX_SAFE_INTEGER);
const integrationSchema = z.strictObject({
  tenantId: z.uuid(),
  mappedUserId: z.uuid(),
  integrationId: z.uuid(),
  mappingId: z.uuid(),
  integrationRevision: counter,
  mappingRevision: counter,
  sessionRevision: counter,
  scopeRevision: counter,
  lineageId: z.uuid(),
  lineageGeneration: counter,
  purpose: z.enum(['full_iframe', 'dialog_iframe']),
  subjectId: z.uuid().nullable(),
  enabled: z.boolean(),
  expiresAt: z.number(),
  allowedOperations: z.array(
    z.strictObject({
      operation: z.enum(['subject_mark_read', 'session_replay', 'history_read']),
      method: z.string(),
      pathTemplate: z.string(),
    }),
  ),
});
const authoritySchema = z.strictObject({
  role: z.enum(['tenant_admin', 'supervisor', 'manager']),
  configVersion: counter,
  assignmentVersion: counter,
  integration: integrationSchema.nullable(),
  accounts: z.array(
    z.strictObject({
      accountId: z.uuid(),
      provider: z.enum(['telegram', 'whatsapp', 'max']),
      configVersion: counter,
      accountGeneration: counter,
      effectiveCutoff: z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{6}\+00:00$/u)
        .nullable(),
    }),
  ),
});

/** Only the owning read operation supplies these current facts after real authorization. */
export function historyAuthorityDigest(facts: HistoryAuthorityFacts): string {
  const parsed = authoritySchema.safeParse(facts);
  if (!parsed.success) throw new HistoryCursorUnavailableError();
  const accounts = [...parsed.data.accounts].sort((a, b) =>
    a.accountId < b.accountId ? -1 : a.accountId > b.accountId ? 1 : 0,
  );
  if (new Set(accounts.map((account) => account.accountId)).size !== accounts.length)
    throw new HistoryCursorUnavailableError();
  return createHash('sha256')
    .update(JSON.stringify({ ...parsed.data, accounts }))
    .digest('hex');
}
function requireActualPurpose(
  context: Omit<HistoryCursorContext, 'authorityDigest'>,
  authority: HistoryAuthorityFacts,
): void {
  if (context.authenticationPurpose === 'local_cookie') {
    if (authority.integration !== null) throw new HistoryCursorUnavailableError();
    return;
  }
  const integration = authority.integration;
  if (integration?.purpose !== context.authenticationPurpose)
    throw new HistoryCursorUnavailableError();
  if (integration.tenantId !== context.tenantId || integration.mappedUserId !== context.actorUserId)
    throw new HistoryCursorUnavailableError();
  if (integration.purpose === 'dialog_iframe' && integration.subjectId !== context.subjectId)
    throw new HistoryCursorUnavailableError();
}
export function currentHistoryCursorContext(
  input: Readonly<{
    context: Omit<HistoryCursorContext, 'authorityDigest'>;
    authority: HistoryAuthorityFacts;
  }>,
): HistoryCursorContext & Readonly<{ authorityDigest: string }> {
  requireActualPurpose(input.context, input.authority);
  return Object.freeze({
    ...input.context,
    authorityDigest: historyAuthorityDigest(input.authority),
  });
}

@Injectable()
export class CurrentHistoryContextFactory extends HistoryContextFactory {
  create(input: HistoryContextInput): HistoryCursorContext & Readonly<{ authorityDigest: string }> {
    return currentHistoryCursorContext(input);
  }
}
