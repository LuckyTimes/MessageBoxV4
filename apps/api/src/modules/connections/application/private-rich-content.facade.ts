import { isDeepStrictEqual } from 'node:util';
import type { RuntimeAccountIdentity, RuntimeAllocation } from './provider-account-lifecycle.js';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DomainError } from '#shared/domain/domain-error';

export class PrivateRichContentUnavailable extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';

  constructor(readonly storyCapability?: 'unsupported' | 'unknown') {
    super('Content is temporarily unavailable.');
  }
}

export interface PrivateContentTarget {
  readonly accountId: string;
  readonly provider: 'whatsapp' | 'max';
  readonly nativeConversationId: string;
  readonly nativePeerId: string;
  readonly operation: 'story' | 'avatar';
}

export interface PrivateContentAccount {
  readonly tenantId: string;
  readonly accountId: string;
  readonly provider: PrivateContentTarget['provider'];
  readonly accountGeneration: number;
  readonly configVersion: number;
  readonly resourceRevision: number;
}

export type PrivateContentPermit = Readonly<{
  account: PrivateContentAccount;
  stamp: string;
  proof: object;
}>;

export interface PrivateContentBytes {
  readonly mime: string;
  readonly bytes: Uint8Array;
}

export type PrivateStoryDescriptor = Readonly<{ mediaId: string; mime: string; size: number }>;

export function validStoryDescriptor({ mediaId, size }: PrivateStoryDescriptor): boolean {
  return (
    mediaId.length > 0 &&
    mediaId.length <= 1024 &&
    mediaId.isWellFormed() &&
    !/[\p{Cc}/\\]/u.test(mediaId) &&
    Number.isSafeInteger(size) &&
    size > 0 &&
    size <= 52_428_800
  );
}

export function matchesRichContentAllocation(
  allocation: RuntimeAllocation,
  identity: RuntimeAccountIdentity,
  version: number,
): boolean {
  return (
    isDeepStrictEqual(allocation.account, identity) &&
    allocation.route.provider === identity.provider &&
    allocation.connectorSelectionVersion === version
  );
}

export abstract class PrivateRichContentFacade {
  abstract prepare(
    scope: TransactionScope,
    target: PrivateContentTarget,
    signal: AbortSignal,
  ): Promise<PrivateContentPermit | null>;

  abstract readStory(
    proof: object,
    media: PrivateStoryDescriptor,
    signal: AbortSignal,
  ): Promise<Uint8Array | null>;

  abstract readAvatar(proof: object, signal: AbortSignal): Promise<PrivateContentBytes | null>;
}
