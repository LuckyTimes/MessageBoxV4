import type { ProviderDirectResolveRoute } from '#modules/connections';
import { DomainError } from '#shared/domain/domain-error';

export type ConversationResolveAddress = Readonly<{
  kind: 'phone' | 'username';
  value: string;
}>;

export type ConversationResolveCommand = Readonly<{
  accountId: string;
  address: ConversationResolveAddress;
}>;

export type ConversationResolveAccount = Readonly<{
  tenantId: string;
  accountId: string;
  provider: 'telegram' | 'whatsapp' | 'max';
  accountGeneration: number;
  configVersion: number;
  resourceRevision: number;
}>;

export type ConversationResolveCapabilities = Readonly<{
  account: ConversationResolveAccount;
  addressKind: ConversationResolveAddress['kind'];
  readiness: 'ready' | 'unavailable' | 'unknown';
  runtimeEpoch: string | null;
  resolve: boolean | null;
  startConversation: boolean | null;
}>;

export type ObserveResolveCapabilities = (
  signal: AbortSignal,
) => Promise<ConversationResolveCapabilities | null>;

export type ConversationResolveLookup = Readonly<{
  account: ConversationResolveAccount;
  route: ProviderDirectResolveRoute;
  runtimeEpoch: string;
  address: ConversationResolveAddress;
  signal: AbortSignal;
}>;

export type CanonicalDirectIdentity = Readonly<{
  provider: ConversationResolveAccount['provider'];
  conversationId: string;
  peerId: string;
  alternateId?: string;
  phone?: string;
}>;

export type ConversationResolveCandidate = Readonly<{
  conversationId: string;
  subjectId: string;
  subjectVersion: number;
  assignmentVersion: number;
  dialogGeneration: number;
}>;

export type ResolvedConversation = Readonly<{
  status: 'resolved';
  conversationId: string;
  subjectId: string;
}>;

export abstract class ConversationResolveProvider {
  /** Reads previously observed, account-bound facts without external I/O. */
  abstract capabilities(
    account: ConversationResolveAccount,
    addressKind: ConversationResolveAddress['kind'],
    route: ProviderDirectResolveRoute,
  ): ConversationResolveCapabilities | null;
  nativeAdmission?(
    route: ProviderDirectResolveRoute,
    kind: ConversationResolveAddress['kind'],
  ): ObserveResolveCapabilities | undefined;

  /** A found observation carries direct identity and the account/epoch that produced it. */
  abstract lookup(input: ConversationResolveLookup): Promise<unknown>;
}

type ResolveRefusalReason = 'resource_unavailable' | 'unsupported_address' | 'provider_unavailable';

export type ConversationResolveRefusal = Readonly<{
  status: 'unavailable';
  reason: ResolveRefusalReason;
}>;

export function resolveRefused(reason: ResolveRefusalReason): ConversationResolveRefusal {
  return { status: 'unavailable', reason };
}

export class InvalidConversationResolveError extends DomainError {
  readonly code = 'VALIDATION_FAILED';
  readonly kind = 'validation';
  constructor() {
    super('Invalid conversation resolve request.');
  }
}

export class ConversationResolveCreationDenied extends DomainError {
  readonly code = 'RESOURCE_UNAVAILABLE';
  readonly kind = 'not_found';
  constructor() {
    super('Conversation is unavailable.');
  }
}
