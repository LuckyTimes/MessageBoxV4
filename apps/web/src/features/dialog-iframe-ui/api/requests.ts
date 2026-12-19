import {
  MessageBoxDialogBindRequest,
  MessageBoxDialogBindResponse,
  MessageBoxDialogBindTargetsQuery,
  MessageBoxDialogBindTargetsResponse,
  MessageBoxDialogCommunityOpenRequest,
  MessageBoxDialogCommunityOpenResponse,
  MessageBoxDialogCommunityTreeQuery,
  MessageBoxDialogCommunityTreeResponse,
  MessageBoxDialogSnapshotResponse,
  MessageBoxDialogTransferResponse,
  type MessageBoxDialogExchangeRequest,
} from '@app/contracts';
import { HttpFailure, requestDialogEmbedExchange, requestJson } from '#shared/api';
import type { AccessScope, Credentials } from '#shared/api';
import type { z } from 'zod';

export type DialogSnapshot = z.infer<typeof MessageBoxDialogSnapshotResponse>;
export type DialogAuthority = Readonly<
  Pick<DialogSnapshot, 'subjectId' | 'scopeRevision' | 'expiresAt'>
>;

export type DialogScope = Readonly<{
  accessScope: AccessScope;
  subjectId: string;
  scopeRevision: number;
}>;
export type DialogTransferOutcome =
  | { kind: 'transferred' | 'access-revoked'; scopeRevision: number }
  | { kind: 'uncertain' | 'rejected' };
export type DialogChannel = Pick<
  DialogSnapshot['candidates'][number],
  'accountId' | 'conversationId'
>;
export type DialogBindTarget = MessageBoxDialogBindTargetsResponse['targets'][number];
export type DialogScopeChange = Readonly<{
  subjectId: string;
  scopeRevision: number;
  status: 'bound' | 'opened' | 'access_revoked';
}>;
export type DialogReadFailure = 'denied' | 'expired' | 'conflict' | 'stale';
export type DialogTransport = Readonly<{
  authority: DialogAuthority;
  credentials: Extract<Credentials, { mode: 'bearer' }>;
  snapshot: (signal: AbortSignal) => Promise<DialogSnapshot>;
  transfer: (
    snapshot: DialogSnapshot,
    targetGroupId: string,
    signal: AbortSignal,
  ) => Promise<DialogTransferOutcome>;
}>;

export function createDialogScope({ subjectId, scopeRevision }: DialogAuthority): {
  controller: AbortController;
  scope: DialogScope;
} {
  const controller = new AbortController();
  const accessScope = { identity: window.crypto.randomUUID(), signal: controller.signal };
  return { controller, scope: { accessScope, subjectId, scopeRevision } };
}

export function classifyDialogRead(error: unknown): DialogReadFailure {
  if (!(error instanceof HttpFailure) || error.code === 'TRANSACTION_BUSY') return 'stale';
  switch (error.status) {
    case 401:
    case 403:
    case 404:
      return 'denied';
    case 409:
      return 'conflict';
    case 410:
      return 'expired';
    default:
      return 'stale';
  }
}

export function prepareDialogLaunch(
  input: MessageBoxDialogExchangeRequest | null,
  isScrubbed: boolean,
): boolean {
  try {
    const url = new URL(window.location.href);
    const codes = url.searchParams.getAll('code');
    if (codes.length > 0) {
      url.searchParams.delete('code');
      window.history.replaceState(window.history.state, '', url);
    }
    if (url.pathname !== '/embed/launch' || !input) return false;
    if (isScrubbed) return codes.length === 0 && !url.search && !url.hash;
    return codes.length === 1 && codes[0] === input.code && url.search === '';
  } catch {
    return false;
  }
}

export async function openDialogTransport(
  input: MessageBoxDialogExchangeRequest,
  signal: AbortSignal,
): Promise<DialogTransport> {
  const scope = { identity: window.crypto.randomUUID(), signal };
  const { bearer, subjectId, scopeRevision, expiresAt } = await requestDialogEmbedExchange({
    input,
    scope,
  });
  if (bearer.length === 0) throw new HttpFailure('protocol');
  const credentials = { mode: 'bearer', token: bearer } as const;
  return {
    authority: { subjectId, scopeRevision, expiresAt },
    credentials,
    snapshot: (signal: AbortSignal) =>
      requestJson({
        baseUrl: '/api',
        endpoint: '/v1/dialog-embed/snapshot',
        credentials,
        schema: MessageBoxDialogSnapshotResponse,
        scope,
        signal,
      }),
    transfer: (snapshot, targetGroupId, signal) =>
      sendTransfer({ credentials, scope, signal }, snapshot, targetGroupId),
  };
}

const transferRejectionStatuses = [400, 401, 403, 404, 409, 410, 422];

async function sendTransfer(
  access: Pick<Parameters<typeof requestJson>[0], 'credentials' | 'scope' | 'signal'>,
  { subjectId, scopeRevision, current }: DialogSnapshot,
  targetGroupId: string,
): Promise<DialogTransferOutcome> {
  try {
    const reply = await requestJson({
      ...access,
      baseUrl: '/api',
      endpoint: '/v1/dialog-embed/transfer',
      method: 'POST',
      scopeRevision,
      schema: MessageBoxDialogTransferResponse,
      body: {
        subjectId,
        idempotencyKey: window.crypto.randomUUID(),
        targetGroupId,
        expectedVersion: current.subject_version,
        expectedAssignmentVersion: current.assignment_version,
        expectedGeneration: current.dialog_generation,
      },
    });
    if (reply.subjectId !== subjectId || reply.scopeRevision <= scopeRevision) {
      return { kind: 'uncertain' };
    }
    return {
      kind: reply.status === 'access_revoked' ? 'access-revoked' : 'transferred',
      scopeRevision: reply.scopeRevision,
    };
  } catch (error) {
    if (
      error instanceof HttpFailure &&
      error.kind === 'http' &&
      error.status !== undefined &&
      transferRejectionStatuses.includes(error.status)
    ) {
      return { kind: 'rejected' };
    }
    return { kind: 'uncertain' };
  }
}

export function dialogTransferTargets({
  current,
  targets,
}: DialogSnapshot): DialogSnapshot['targets'] {
  const currentGroup = current.current_group_id?.toLowerCase();
  return targets.filter(({ id }) => id !== currentGroup);
}

type DialogBaseline = DialogSnapshot | DialogAuthority;
const snapshotVersions = ['subject_version', 'assignment_version', 'dialog_generation'] as const;

export function checkDialogSnapshot(
  before: DialogBaseline | null,
  after: DialogSnapshot,
  minimumRevision: number,
): 'current' | 'advanced' | 'conflict' | 'stale' {
  if (!before || after.scopeRevision < Math.max(before.scopeRevision, minimumRevision))
    return 'stale';
  const { current, history, subjectId } = after;
  if (
    [current, history].some((part) => part.subject_id.toLowerCase() !== subjectId) ||
    snapshotVersions.some((field) => current[field] !== history[field]) ||
    history.has_more !== Boolean(history.older_cursor) ||
    (after.scopeRevision === before.scopeRevision && subjectId !== before.subjectId)
  )
    return 'conflict';
  return resourcesChanged(before, after) ? 'advanced' : 'current';
}

function resourcesChanged(before: DialogBaseline, after: DialogSnapshot): boolean {
  if (after.scopeRevision > before.scopeRevision) return true;
  if (!('history' in before)) return false;
  return (
    before.history.access_revision !== after.history.access_revision ||
    before.current.assignment_version !== after.current.assignment_version ||
    before.current.dialog_generation !== after.current.dialog_generation
  );
}

export interface DialogReadContext {
  scope: DialogScope;
  data: DialogSnapshot;
  credentials: DialogTransport['credentials'];
}

type DialogResource = Pick<DialogReadContext, 'scope' | 'credentials'>;

export function resourceRequest(
  context: DialogResource,
  signal: AbortSignal,
): {
  baseUrl: string;
  credentials: DialogTransport['credentials'];
  scope: AccessScope;
  scopeRevision: number;
  signal: AbortSignal;
} {
  const { scope, credentials } = context;
  return {
    baseUrl: '/api',
    credentials,
    scope: scope.accessScope,
    scopeRevision: scope.scopeRevision,
    signal,
  };
}

export async function readDialogBindTargets(
  context: DialogResource,
  query: MessageBoxDialogBindTargetsQuery,
  signal: AbortSignal,
): Promise<MessageBoxDialogBindTargetsResponse> {
  const { conversationId, q, cursor } = MessageBoxDialogBindTargetsQuery.parse(query);
  const search = new URLSearchParams({ conversationId });
  if (q) search.set('q', q);
  if (cursor) search.set('cursor', cursor);
  const result = await requestJson({
    ...resourceRequest(context, signal),
    endpoint: '/v1/dialog-embed/bind-targets?' + search.toString(),
    schema: MessageBoxDialogBindTargetsResponse,
  });
  const { subjectId, scopeRevision } = context.scope;
  if (result.subjectId !== subjectId || result.scopeRevision !== scopeRevision)
    throw new HttpFailure('protocol');
  return result;
}

export async function bindDialog(
  context: DialogReadContext,
  channel: DialogChannel,
  target: DialogBindTarget,
  signal: AbortSignal,
): Promise<DialogScopeChange> {
  const { scope, data } = context;
  const { current } = data;
  const result = await requestJson({
    ...resourceRequest(context, signal),
    endpoint: '/v1/dialog-embed/bind',
    method: 'POST',
    schema: MessageBoxDialogBindResponse,
    body: MessageBoxDialogBindRequest.parse({
      conversationId: channel.conversationId,
      binding: {
        source_subject_id: scope.subjectId,
        account_id: channel.accountId,
        expected_source_version: current.subject_version,
        expected_source_assignment_version: current.assignment_version,
        expected_source_generation: current.dialog_generation,
        idempotency_key: window.crypto.randomUUID(),
        target: {
          kind: 'existing',
          contact_id: target.contactId,
          expected_version: target.subjectVersion,
          expected_assignment_version: target.assignmentVersion,
          expected_generation: target.dialogGeneration,
        },
      },
    }),
  });
  if (result.status === 'bound' && result.subjectId !== target.contactId)
    throw new HttpFailure('protocol');
  return result;
}

export function readDialogCommunity(
  context: DialogResource,
  accountId: string,
  signal: AbortSignal,
): Promise<MessageBoxDialogCommunityTreeResponse> {
  const search = new URLSearchParams(MessageBoxDialogCommunityTreeQuery.parse({ accountId }));
  return requestJson({
    ...resourceRequest(context, signal),
    endpoint: '/v1/dialog-embed/community/tree?' + search.toString(),
    schema: MessageBoxDialogCommunityTreeResponse,
  });
}

export function openDialogCommunity(
  context: DialogResource,
  selectors: MessageBoxDialogCommunityOpenRequest,
  signal: AbortSignal,
): Promise<DialogScopeChange> {
  return requestJson({
    ...resourceRequest(context, signal),
    endpoint: '/v1/dialog-embed/community/open',
    method: 'POST',
    schema: MessageBoxDialogCommunityOpenResponse,
    body: MessageBoxDialogCommunityOpenRequest.parse(selectors),
  });
}
