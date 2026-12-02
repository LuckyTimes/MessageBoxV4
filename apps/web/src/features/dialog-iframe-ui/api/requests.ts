import { MessageBoxDialogSnapshotResponse, MessageBoxDialogTransferResponse } from '@app/contracts';
import type { MessageBoxDialogExchangeRequest } from '@app/contracts';
import { HttpFailure, requestDialogEmbedExchange, requestJson } from '#shared/api';
import type { AccessScope } from '#shared/api';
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
export type DialogReadFailure = 'denied' | 'expired' | 'conflict' | 'stale';
export type DialogTransport = Readonly<{
  authority: DialogAuthority;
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
  if (!(error instanceof HttpFailure)) return 'stale';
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

export function checkDialogSnapshot(
  before: DialogAuthority | null,
  after: DialogSnapshot,
  minimumRevision: number,
): 'current' | 'advanced' | 'conflict' | 'stale' {
  if (!before || after.scopeRevision < Math.max(before.scopeRevision, minimumRevision))
    return 'stale';
  if (
    after.current.subject_id.toLowerCase() !== after.subjectId ||
    after.history.subject_id.toLowerCase() !== after.subjectId ||
    (after.scopeRevision === before.scopeRevision && after.subjectId !== before.subjectId)
  ) {
    return 'conflict';
  }
  return after.scopeRevision > before.scopeRevision ? 'advanced' : 'current';
}
