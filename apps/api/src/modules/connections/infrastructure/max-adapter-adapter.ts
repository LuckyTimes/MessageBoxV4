import { maxOriginSchema, maxNoInitiation } from './max-outbound-evidence.js';
import { z } from 'zod';
import type {
  EventResult,
  LookupResult,
  ProviderOutboundBackend,
} from '../application/provider-outbound-registration.js';
import {
  matchesMaxDispatch,
  matchesMaxLookup,
  maxAttemptOrigin,
  observeMaxAcceptance,
  projectMaxLookup,
  projectMaxSend,
} from '../application/max-adapter.js';
import type { DeliveryAttemptSnapshot } from '../domain/delivery-observation.js';
import {
  resolveMaxTarget,
  sameMaxAccount,
  sameMaxTarget,
  type MaxAttemptOrigin,
} from '../domain/max-adapter.js';
import type {
  BackendSendResult,
  DispatchPayload,
  NativePreparedAttachment,
  NativeRoute,
  ProviderDispatchInvocation,
  RuntimeReadiness,
  SendOperation,
} from '../domain/provider-outbound.js';
import { nativeTargetFingerprint } from './provider-outbound-validation.js';

const maxId = z.string().regex(/^(?:0|-?[1-9][0-9]{0,21})$/u);
const cid = z.string().regex(/^[1-9][0-9]{0,21}$/u);
const opaque = z
  .string()
  .min(1)
  .refine((value) => value.isWellFormed() && !value.includes('\0'));
const digest = z.string().regex(/^[a-f0-9]{64}$/u);
const counter = z.int().nonnegative();
const account = {
  tenantId: z.uuid(),
  accountId: z.uuid(),
  nativeAccountId: opaque,
  nativeIdentityFingerprint: digest,
  accountGeneration: counter,
};
const executionScope = { ...account, configVersion: counter, resourceRevision: counter.min(1) };
const chat = {
  ownUserId: maxId.refine((value) => value !== '0'),
  chats: z
    .array(
      z.strictObject({
        id: maxId,
        type: z.enum(['DIALOG', 'CHAT', 'CHANNEL', 'UNKNOWN']),
      }),
    )
    .max(2),
};
const target = z.strictObject({ ...executionScope, ...chat, runtimeEpoch: opaque });
const scopedOperation = {
  ...executionScope,
  operation: z.enum(['message.text', 'message.document', 'message.voice']),
};
const readiness = z.discriminatedUnion('kind', [
  z.strictObject({ ...scopedOperation, kind: z.literal('ready'), runtimeEpoch: opaque }),
  z.strictObject({
    ...scopedOperation,
    kind: z.literal('not_ready'),
    reason: z.enum(['unknown', 'unsupported', 'unavailable', 'busy']),
  }),
]);
const proofIdentity = {
  nativeAccountId: opaque,
  chatId: maxId,
  peerId: maxId,
  cid,
  externalMessageId: maxId,
};
const ledger = z.strictObject({
  origin: maxOriginSchema,
  target: z.strictObject(chat),
  cid,
  runtimeEpoch: opaque.optional(),
  dispatchAdmissionId: z.uuid().optional(),
  keysForCid: z.array(z.uuid()).max(2),
  evidence: z.array(
    z.discriminatedUnion('source', [
      z.strictObject({ ...proofIdentity, source: z.literal('msg_send') }),
      z.strictObject({ ...proofIdentity, source: z.literal('own_echo'), senderId: maxId }),
    ]),
  ),
});

type MaxDocument = Readonly<{
  name: string;
  mime_type: string;
  size: number;
  content_base64: string;
  kind: 'document' | 'voice';
  duration_ms?: number;
}>;
type MaxSendPayload = Readonly<{
  idempotency_key: string;
  external_conversation_id: string;
  text: string | null;
  documents: readonly MaxDocument[];
}>;
export type MaxSendRequest = Readonly<{
  origin: MaxAttemptOrigin;
  expectedRuntimeEpoch: string;
  dispatchAdmissionId: string;
  payload: MaxSendPayload;
}>;

/** Trusted server-side runtime binding. Readbacks must come from native state, not request echoes. */
export abstract class MaxOutboundRuntime {
  abstract readReadiness(
    route: NativeRoute,
    operation: SendOperation,
    signal: AbortSignal,
  ): Promise<unknown>;
  abstract readChat(
    route: NativeRoute,
    externalConversationId: string,
    signal: AbortSignal,
  ): Promise<unknown>;
  /**
   * At the native boundary, recheck the epoch and account-local target, and persist the exact
   * key, fingerprint and CID before MSG_SEND. An existing key only re-reads its original result.
   */
  abstract sendOnce(
    route: NativeRoute,
    input: MaxSendRequest,
    signal: AbortSignal,
  ): Promise<unknown>;
  /** Read a durable attempt and its evidence by the original key. Null means no matching row. */
  abstract readByKey(
    route: NativeRoute,
    providerKey: string,
    signal: AbortSignal,
  ): Promise<unknown>;
}

function sameExecutionScope(
  route: NativeRoute,
  scope: z.infer<typeof target> | z.infer<typeof readiness>,
): boolean {
  return (
    sameMaxAccount(route, scope) &&
    route.configVersion === scope.configVersion &&
    route.resourceRevision === scope.resourceRevision
  );
}

function captureLedger(value: unknown) {
  const parsed = ledger.safeParse(value);
  if (!parsed.success) return undefined;
  const { origin } = parsed.data;
  return nativeTargetFingerprint({ ...origin, provider: 'max' }) === origin.nativeTargetFingerprint
    ? parsed.data
    : undefined;
}

function matchesAttachment(
  payload: Exclude<DispatchPayload, { operation: 'message.text' }>,
  attachment: NativePreparedAttachment | undefined,
): attachment is NativePreparedAttachment {
  return (
    attachment?.uploadId === payload.attachmentId &&
    attachment.attachmentId === payload.messageAttachmentId &&
    attachment.sha256 === payload.sha256 &&
    attachment.bytes.byteLength === payload.bytes &&
    attachment.mimeType === payload.mimeType
  );
}

function documentPayload(record: ProviderDispatchInvocation): readonly MaxDocument[] | undefined {
  const { payload, preparedAttachment: attachment } = record;
  if (payload.operation === 'message.text') return attachment ? undefined : [];
  if (!matchesAttachment(payload, attachment)) return undefined;
  const document = {
    name: attachment.filename,
    mime_type: attachment.mimeType,
    size: attachment.bytes.byteLength,
    content_base64: Buffer.from(attachment.bytes).toString('base64'),
  };
  if (payload.operation === 'message.document') return [{ ...document, kind: 'document' }];
  if (payload.durationSeconds === null) return undefined;
  return [{ ...document, kind: 'voice', duration_ms: Math.round(payload.durationSeconds * 1000) }];
}

function lookupResult(
  route: NativeRoute,
  snapshot: DeliveryAttemptSnapshot,
  raw: unknown,
): LookupResult {
  if (raw === null) return { status: 'not_observed', reason: 'not_found' };
  const row = captureLedger(raw);
  if (!row) return { status: 'not_observed', reason: 'invalid_response' };
  if (
    row.dispatchAdmissionId &&
    row.dispatchAdmissionId !== snapshot.dispatchOrigin?.dispatchAdmissionId
  )
    return { status: 'not_observed', reason: 'invalid_response' };
  const outcome = observeMaxAcceptance(route, snapshot, row);
  return outcome.status === 'observed'
    ? projectMaxLookup(snapshot, row, outcome.externalId)
    : outcome;
}

function isCancelled(signal: AbortSignal): boolean {
  return signal.aborted;
}

export class MaxOutboundBackend implements ProviderOutboundBackend {
  readonly provider = 'max';
  constructor(private readonly runtime: MaxOutboundRuntime) {}

  async checkSendReadiness(
    route: NativeRoute,
    operation: SendOperation,
    signal: AbortSignal,
  ): Promise<RuntimeReadiness> {
    const unknown = { kind: 'not_ready', reason: 'unknown' } as const;
    if (route.provider !== 'max' || isCancelled(signal)) return unknown;
    try {
      const parsed = readiness.safeParse(
        await this.runtime.readReadiness(route, operation, signal),
      );
      if (isCancelled(signal) || !parsed.success) return unknown;
      const result = parsed.data;
      if (result.operation !== operation || !sameExecutionScope(route, result)) return unknown;
      return result.kind === 'ready'
        ? { kind: 'ready', runtimeEpoch: result.runtimeEpoch }
        : { kind: 'not_ready', reason: result.reason };
    } catch {
      return { kind: 'not_ready', reason: 'unavailable' };
    }
  }

  private async currentTarget(
    route: NativeRoute,
    request: MaxSendRequest,
    signal: AbortSignal,
  ): Promise<boolean> {
    const expected = request.origin.nativeTarget;
    const parsed = target.safeParse(
      await this.runtime.readChat(route, expected.externalConversationId, signal),
    );
    if (!parsed.success || isCancelled(signal)) return false;
    const current = parsed.data;
    const resolved = resolveMaxTarget(current);
    return (
      current.runtimeEpoch === request.expectedRuntimeEpoch &&
      sameExecutionScope(route, current) &&
      resolved !== undefined &&
      sameMaxTarget(expected, resolved)
    );
  }

  async send(
    route: NativeRoute,
    record: ProviderDispatchInvocation,
    expectedRuntimeEpoch: string,
    signal: AbortSignal,
  ): Promise<BackendSendResult> {
    const unconfirmed = { kind: 'unknown', providerKey: record.providerKey } as const;
    if (!matchesMaxDispatch(route, record) || isCancelled(signal)) return unconfirmed;
    try {
      const documents = documentPayload(record);
      if (!documents) return unconfirmed;
      const request: MaxSendRequest = {
        origin: maxAttemptOrigin(route, record),
        expectedRuntimeEpoch,
        dispatchAdmissionId: record.dispatchAdmissionId,
        payload: {
          idempotency_key: record.providerKey,
          external_conversation_id: record.nativeTarget.externalConversationId,
          text: record.payload.text,
          documents,
        },
      };
      if (!(await this.currentTarget(route, request, signal)) || isCancelled(signal))
        return unconfirmed;
      const raw = await this.runtime.sendOnce(route, request, signal);
      if (isCancelled(signal)) return unconfirmed;
      return (
        maxNoInitiation(raw, request) ?? projectMaxSend(route, request.origin, captureLedger(raw))
      );
    } catch {
      return unconfirmed;
    }
  }

  async byKey(
    route: NativeRoute,
    snapshot: DeliveryAttemptSnapshot,
    signal: AbortSignal,
  ): Promise<LookupResult> {
    if (!matchesMaxLookup(route, snapshot))
      return { status: 'not_observed', reason: 'invalid_response' };
    if (isCancelled(signal)) return { status: 'not_observed', reason: 'cancelled' };
    try {
      const raw = await this.runtime.readByKey(route, snapshot.providerKey, signal);
      if (isCancelled(signal)) return { status: 'not_observed', reason: 'cancelled' };
      return lookupResult(route, snapshot, raw);
    } catch {
      return { status: 'not_observed', reason: isCancelled(signal) ? 'cancelled' : 'unavailable' };
    }
  }

  ownsEventReference(): boolean {
    return false;
  }

  verifyEvent(): Promise<EventResult> {
    return Promise.resolve({ status: 'not_observed', reason: 'unsupported' });
  }
}
