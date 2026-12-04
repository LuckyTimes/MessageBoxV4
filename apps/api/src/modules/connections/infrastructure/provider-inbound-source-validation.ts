import type { ProviderCapabilityConnector } from '#platform/config/env.schema';
import type { NativeInboundEnvelope } from '../domain/provider-inbound-envelope.js';
import type { InboundOrigin } from '../domain/provider-inbound.js';
import { isDeepStrictEqual } from 'node:util';
import { z } from 'zod';
import type {
  CapturedBoundary,
  ConfirmedCreation,
  CreationBinding,
  NativeCreationCut,
  UnknownCreation,
} from '../application/provider-inbound.facade.js';
import type { InboundBatchView } from '../domain/provider-inbound.js';
import {
  isTelegramDirectPeer,
  isTelegramRoute,
  telegramMessageMatchesPeer,
} from '../domain/telegram-adapter.js';
import { nativeEnvelopeSchema } from './provider-inbound-envelope.js';
import type { InboundSourceSnapshot } from '../application/provider-inbound-source.facade.js';
import { ProviderInboundUnavailableError } from '../domain/provider-inbound.js';
import { captureInboundOrigin, fingerprint } from './provider-inbound-validation.js';

const sourceId = z
  .string()
  .min(1)
  .max(128)
  .regex(/^[a-zA-Z0-9][a-zA-Z0-9:._-]*$/u);
const snapshot = z.strictObject({
  purpose: z.literal('native_account_inbound'),
  origin: z.unknown(),
  runtimeEpoch: z
    .string()
    .min(1)
    .max(256)
    .refine((value) => value.isWellFormed() && !/\p{Cc}/u.test(value)),
  expiresAt: z.iso.datetime({ offset: true }),
});
export function captureSourceId(raw: unknown): string {
  const value = sourceId.safeParse(raw);
  if (!value.success) throw new ProviderInboundUnavailableError();
  return value.data;
}
export function captureSourceSnapshot(raw: unknown): InboundSourceSnapshot {
  const value = snapshot.safeParse(raw);
  if (!value.success || Date.parse(value.data.expiresAt) <= Date.now())
    throw new ProviderInboundUnavailableError();
  return Object.freeze({ ...value.data, origin: captureInboundOrigin(value.data.origin) });
}

// A route comes from the purge owner's committed readback. A journal cursor covers delivery only.
export const committedRoute = z
  .strictObject({
    tenantId: z.uuid(),
    accountId: z.uuid(),
    subjectId: z.uuid(),
    conversationId: z.uuid(),
    peerId: z.string().refine(isTelegramDirectPeer),
    dialogGeneration: z.int().positive(),
    boundaryId: z.uuid(),
  })
  .readonly();
const pts = z.int().nonnegative().max(2147483647);
export const nativeCut = z.strictObject({ id: z.uuid(), stream: z.uuid(), pts }).readonly();
const captured = z.strictObject({
  status: z.literal('captured'),
  binding: z.unknown(),
  cut: nativeCut,
});
const verified = z.strictObject({
  status: z.literal('after'),
  binding: z.unknown(),
  cut: nativeCut,
  event: nativeEnvelopeSchema,
  cursor: z.string(),
  pts,
  ptsCount: pts.positive(),
  rawSha256: z.string().regex(/^[0-9a-f]{64}$/u),
});
export const unknownCreation = Object.freeze({ status: 'unknown' } as const);
export function capturedBoundary(
  raw: unknown,
  binding: CreationBinding,
): CapturedBoundary | UnknownCreation {
  const result = captured.safeParse(raw);
  if (!result.success || !isDeepStrictEqual(result.data.binding, binding)) return unknownCreation;
  return Object.freeze({ status: 'captured' as const, binding, cut: result.data.cut });
}
type CreationCandidate = Readonly<{
  event: Extract<NativeInboundEnvelope, { kind: 'message' }>;
  cursor: string;
  batchFingerprint: string;
}>;
export function creationCandidate(
  view: InboundBatchView,
  binding: CreationBinding,
  eventId: string,
): CreationCandidate {
  if (!isDeepStrictEqual(view.origin, binding.origin)) throw new ProviderInboundUnavailableError();
  const event = view.page.items.find((item) => item.event_id === eventId);
  if (event?.kind !== 'message') throw new ProviderInboundUnavailableError();
  const { payload } = event;
  const peer = binding.route.peerId;
  if (
    payload.conversation_kind !== 'direct' ||
    payload.direction !== 'inbound' ||
    payload.source !== 'live' ||
    payload.external_conversation_id !== peer ||
    payload.identity.external_peer_id !== peer ||
    !telegramMessageMatchesPeer(payload.external_message_id, peer)
  )
    throw new ProviderInboundUnavailableError();
  return Object.freeze({
    event,
    cursor: view.page.next_cursor,
    batchFingerprint: view.fingerprint,
  });
}
export function verifiedCreation(
  raw: unknown,
  binding: CreationBinding,
  cut: NativeCreationCut,
  candidate: CreationCandidate,
): ConfirmedCreation | UnknownCreation {
  const parsed = verified.safeParse(raw);
  if (!parsed.success) return unknownCreation;
  const result = parsed.data;
  if (
    !isDeepStrictEqual(result.binding, binding) ||
    !isDeepStrictEqual(result.cut, cut) ||
    !isDeepStrictEqual(result.event, candidate.event) ||
    result.cursor !== candidate.cursor ||
    result.pts - result.ptsCount < cut.pts
  )
    return unknownCreation;
  return Object.freeze({
    status: 'after' as const,
    binding,
    cut,
    eventId: candidate.event.event_id,
    nativeMessageId: candidate.event.payload.external_message_id,
    batchFingerprint: candidate.batchFingerprint,
    envelopeFingerprint: fingerprint(candidate.event),
    pts: result.pts,
    ptsCount: result.ptsCount,
    rawSha256: result.rawSha256,
  });
}
function privateJournalUrl(endpoint: string, account: string, path: string): URL {
  const url = new URL('/v1/accounts/' + encodeURIComponent(account) + '/' + path, endpoint);
  if (
    url.origin !== endpoint ||
    url.pathname !==
      '/v1/accounts/' + encodeURIComponent(account) + '/' + path.replace(/\?.*$/u, '')
  )
    throw new ProviderInboundUnavailableError();
  return url;
}
async function readJournalJson(response: Response): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new ProviderInboundUnavailableError();
  try {
    if (response.status !== 200) throw new ProviderInboundUnavailableError();
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const part = await reader.read();
      if (part.done) break;
      const chunk: unknown = part.value;
      if (!(chunk instanceof Uint8Array)) throw new ProviderInboundUnavailableError();
      size += chunk.byteLength;
      if (size > 16 * 1024 * 1024) throw new ProviderInboundUnavailableError();
      chunks.push(chunk);
    }
    const result: unknown = JSON.parse(
      new TextDecoder('utf-8', { fatal: true }).decode(Buffer.concat(chunks)),
    );
    return result;
  } finally {
    await reader.cancel();
    reader.releaseLock();
  }
}

export async function requestTelegramJournal(
  entry: ProviderCapabilityConnector | undefined,
  origin: InboundOrigin,
  request: Readonly<{ path: string; body: object | undefined }>,
  signal: AbortSignal,
): Promise<unknown> {
  const { path, body } = request;
  if (
    !isTelegramRoute(origin) ||
    entry?.provider !== 'telegram' ||
    entry.companyId !== origin.companyId ||
    entry.profile !== origin.profile ||
    entry.connectorId !== origin.connectorId
  )
    throw new ProviderInboundUnavailableError();
  const url = privateJournalUrl(entry.origin, origin.nativeAccountId, path);
  return readJournalJson(
    await fetch(url, {
      method: body ? 'POST' : 'GET',
      signal,
      redirect: 'error',
      headers: {
        authorization: 'Bearer ' + entry.serviceCredential,
        'content-type': 'application/json',
      },
      ...(body && { body: JSON.stringify(body) }),
    }),
  );
}
