import type { MessageBoxProviderCapabilitiesResponse } from '@app/contracts';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ProviderAccountUnavailableError } from '../domain/provider-accounts.js';
import {
  effectiveOutboundCodePoints,
  effectiveOutboundMediaBytes,
  scopedOutboundSupport,
  type CapabilityContext,
  type CapabilitySupport,
  type ObservedProviderCapabilities,
  type ProviderObservationResult,
  type ProviderPort,
  type ScopedOutboundChatKind,
  type ServerBoundAccount,
} from '../domain/provider-contract.js';
import type { ProviderOperationSnapshot } from './provider-operation-capabilities.js';

export interface ProviderCapabilityResource {
  readonly accountId: string;
  readonly provider: 'telegram' | 'whatsapp' | 'max';
  readonly accountGeneration: number;
  readonly configVersion: number;
  readonly resourceRevision: number;
  readonly observation: 'unobserved' | 'disconnected' | 'connected';
  readonly readiness: 'unknown';
}
/** Opaque handles are local read authority, never a native dispatch permit. */
export abstract class ProviderCapabilitiesFacade {
  /** Native observations remain private until a fresh checked projection. */
  abstract observe(previous: unknown, signal: AbortSignal): Promise<object>;
  abstract project(
    scope: TransactionScope,
    fresh: unknown,
    observation: unknown,
  ): Promise<MessageBoxProviderCapabilitiesResponse>;
  abstract open(scope: TransactionScope, admission: unknown, accountId: string): Promise<object>;
  abstract revalidate(
    scope: TransactionScope,
    handle: unknown,
  ): Promise<ProviderCapabilityResource>;
  /** A previous handle is comparison evidence only; a fresh admission is mandatory. */
  abstract refresh(scope: TransactionScope, admission: unknown, previous: unknown): Promise<object>;
}

type ConfirmedOutboundRoute = Omit<ProviderOperationSnapshot, 'operation'>;
type CandidateOutboundRoute = Omit<ConfirmedOutboundRoute, 'direction' | 'chatKind'> &
  Pick<CapabilityContext, 'direction' | 'chatKind'>;

export interface ScopedOutboundPolicySource {
  readonly route: CandidateOutboundRoute;
  readonly binding: ServerBoundAccount;
  readonly authorityRevision: string;
  readonly validUntilMs: number;
}

/** The owning workflow reacquires current Access, Messaging and Connections facts under
 * their transaction fences on each call. A closed scope or a denied selection yields no facts.
 * The callback runs synchronously inside that scope. The selection is private to the workflow. */
export abstract class ScopedOutboundPolicyAuthority {
  abstract withCurrent<T>(
    selection: unknown,
    signal: AbortSignal,
    project: (source: ScopedOutboundPolicySource | null) => T,
  ): Promise<T>;
}

type CheckedPolicySource = ScopedOutboundPolicySource & Readonly<{ route: ConfirmedOutboundRoute }>;

const routeFields = [
  'tenantId',
  'actorId',
  'subjectId',
  'sessionId',
  'conversationId',
  'accountId',
  'provider',
  'accountGeneration',
  'subjectVersion',
  'assignmentVersion',
  'dialogGeneration',
  'chatKind',
  'direction',
] as const satisfies readonly (keyof ConfirmedOutboundRoute)[];

const bindingFields = [
  'tenantId',
  'accountId',
  'provider',
  'companyId',
  'connectorId',
  'nativeAccountId',
  'resourceRevision',
  'accountGeneration',
  'configVersion',
  'enabled',
  'connected',
  'profile',
  'privateCredentialRef',
] as const satisfies readonly (keyof ServerBoundAccount)[];

function requireLive(signal: AbortSignal, validUntilMs: number): void {
  if (signal.aborted || !Number.isSafeInteger(validUntilMs) || Date.now() >= validUntilMs)
    throw new ProviderAccountUnavailableError();
}

function matchesRoute(binding: ServerBoundAccount, route: CandidateOutboundRoute): boolean {
  return (
    binding.tenantId === route.tenantId &&
    binding.accountId === route.accountId &&
    binding.provider === route.provider &&
    binding.accountGeneration === route.accountGeneration
  );
}

function capturePolicySource(
  source: ScopedOutboundPolicySource | null,
  signal: AbortSignal,
): CheckedPolicySource {
  if (!source) throw new ProviderAccountUnavailableError();
  requireLive(signal, source.validUntilMs);
  const { route, binding, authorityRevision, validUntilMs } = source;
  const { direction, chatKind } = route;
  if (
    direction !== 'outgoing' ||
    (chatKind !== 'direct' && chatKind !== 'group' && chatKind !== 'channel') ||
    !matchesRoute(binding, route) ||
    !/^[a-f0-9]{64}$/u.test(authorityRevision)
  )
    throw new ProviderAccountUnavailableError();
  return Object.freeze({
    route: Object.freeze({ ...route, direction, chatKind }),
    binding: Object.freeze({ ...binding }),
    authorityRevision,
    validUntilMs,
  });
}

function samePolicySource(before: CheckedPolicySource, after: CheckedPolicySource): boolean {
  return (
    before.authorityRevision === after.authorityRevision &&
    routeFields.every((key) => before.route[key] === after.route[key]) &&
    bindingFields.every((key) => before.binding[key] === after.binding[key])
  );
}

const documentMimeTypes = [
  'application/octet-stream',
  'application/pdf',
  'image/jpeg',
  'image/png',
  'text/plain',
] as const;
const voiceMimeTypes = ['audio/ogg'] as const;
type PolicyState = Readonly<{
  support: CapabilitySupport;
  readiness: 'ready' | 'unavailable' | 'unknown';
}>;
type TextPolicy = PolicyState & Readonly<{ maxCodePoints: number | null }>;
type MediaPolicy<Mime extends string> = PolicyState &
  Readonly<{ maxBytes: number | null; allowedMimeTypes: readonly Mime[] | null }>;

export type ScopedOutboundPolicyResponse = Readonly<{
  schemaVersion: 1;
  direction: 'outgoing';
  chatKind: ScopedOutboundChatKind;
  text: TextPolicy;
  document: MediaPolicy<(typeof documentMimeTypes)[number]>;
  voice: MediaPolicy<(typeof voiceMimeTypes)[number]>;
}>;

type ProjectionContext = Readonly<{
  observed: ObservedProviderCapabilities | undefined;
  closedReadiness: 'unavailable' | 'unknown';
  maxCodePoints: number | null;
  advertisedMimeTypes: readonly string[] | null;
  source: CheckedPolicySource;
}>;

function textPolicy(context: ProjectionContext): TextPolicy {
  const support = scopedOutboundSupport(
    context.observed,
    'message.text',
    context.source.route.chatKind,
  );
  const maxCodePoints = support === true ? context.maxCodePoints : null;
  let readiness: PolicyState['readiness'] =
    support === false ? 'unavailable' : context.closedReadiness;
  if (maxCodePoints !== null) readiness = maxCodePoints > 0 ? 'ready' : 'unavailable';
  return Object.freeze({ support, readiness, maxCodePoints });
}

function mediaPolicy<Mime extends string>(
  context: ProjectionContext,
  operation: 'message.document' | 'message.voice',
  acceptedMimeTypes: readonly Mime[],
): MediaPolicy<Mime> {
  const { observed, source } = context;
  const support = scopedOutboundSupport(observed, operation, source.route.chatKind);
  if (support !== true)
    return Object.freeze({
      support,
      readiness: support === false ? 'unavailable' : context.closedReadiness,
      maxBytes: null,
      allowedMimeTypes: null,
    });
  const advertised = context.advertisedMimeTypes;
  const allowedMimeTypes = advertised
    ? Object.freeze(acceptedMimeTypes.filter((mime) => advertised.includes(mime)))
    : null;
  const maxBytes = effectiveOutboundMediaBytes(
    observed,
    operation,
    source.route.direction,
    source.binding,
  );
  let readiness: PolicyState['readiness'] = 'unknown';
  if (allowedMimeTypes?.length === 0) readiness = 'unavailable';
  else if (allowedMimeTypes !== null && maxBytes !== null && context.maxCodePoints !== null)
    readiness = 'ready';
  return Object.freeze({ support, readiness, maxBytes, allowedMimeTypes });
}

function serializeScopedOutboundPolicy(
  source: CheckedPolicySource,
  observation: ProviderObservationResult,
): ScopedOutboundPolicyResponse {
  const observed = observation.status === 'observed' ? observation : undefined;
  const context: ProjectionContext = {
    observed,
    source,
    closedReadiness: observation.status === 'unavailable' ? 'unavailable' : 'unknown',
    maxCodePoints: effectiveOutboundCodePoints(observed),
    advertisedMimeTypes: observed?.sendLimits?.allowedMimeTypes ?? null,
  };
  return Object.freeze({
    schemaVersion: 1,
    direction: source.route.direction,
    chatKind: source.route.chatKind,
    text: textPolicy(context),
    document: mediaPolicy(context, 'message.document', documentMimeTypes),
    voice: mediaPolicy(context, 'message.voice', voiceMimeTypes),
  });
}

/** One read-only observation between independently authorized scopes. */
export class ReadScopedOutboundPolicy {
  constructor(
    private readonly authority: ScopedOutboundPolicyAuthority,
    private readonly provider: ProviderPort,
  ) {}

  async execute(selection: unknown, signal: AbortSignal): Promise<ScopedOutboundPolicyResponse> {
    if (signal.aborted) throw new ProviderAccountUnavailableError();
    const before = await this.authority.withCurrent(selection, signal, (source) =>
      capturePolicySource(source, signal),
    );
    requireLive(signal, before.validUntilMs);
    const observation = await this.observe(before.binding, signal);
    requireLive(signal, before.validUntilMs);
    if (observation.status === 'cancelled') throw new ProviderAccountUnavailableError();

    const projection = await this.authority.withCurrent(selection, signal, (source) => {
      const current = capturePolicySource(source, signal);
      const validUntilMs = Math.min(before.validUntilMs, current.validUntilMs);
      requireLive(signal, validUntilMs);
      if (!samePolicySource(before, current)) throw new ProviderAccountUnavailableError();
      return { validUntilMs, policy: serializeScopedOutboundPolicy(current, observation) };
    });
    requireLive(signal, projection.validUntilMs);
    return projection.policy;
  }

  private async observe(
    binding: ServerBoundAccount,
    signal: AbortSignal,
  ): Promise<ProviderObservationResult> {
    if (!binding.enabled || !binding.connected) return { status: 'unavailable' };
    return this.provider.readCapabilities(binding, signal);
  }
}
