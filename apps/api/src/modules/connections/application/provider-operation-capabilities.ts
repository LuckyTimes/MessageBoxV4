import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { Injectable } from '@nestjs/common';
import type { TransactionRequest } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { CapabilityFact } from '../domain/provider-contract.js';
import type { ProviderMediaByteLimit } from '../domain/provider-media-limits.js';
import { ProviderAccountUnavailableError } from '../domain/provider-accounts.js';

/** Exact owner-derived route and revisions; these values alone never grant authority. */
export interface ProviderOperationSnapshot {
  readonly tenantId: string;
  readonly actorId: string;
  readonly subjectId: string;
  readonly conversationId: string;
  readonly accountId: string;
  readonly provider: 'telegram' | 'whatsapp' | 'max';
  readonly accountGeneration: number;
  readonly subjectVersion: number;
  readonly assignmentVersion: number;
  readonly dialogGeneration: number;
  readonly sessionId: string;
  readonly chatKind: 'direct' | 'group' | 'channel';
  readonly direction: 'outgoing';
  readonly operation: 'message.document' | 'message.voice';
}
export interface CurrentProviderOperation {
  /** Genuine Access context for THIS live scope, never caller-assembled facts. */
  readonly context: object;
  /** Equality digest of checked auth session/kind and current scope lineage/revisions.
   * Private provenance only; the producer still reauthorizes the opaque token each time.
   */
  readonly authorityRevision: string;
  readonly snapshot: ProviderOperationSnapshot;
}
/** Fixed DI owning workflow validates its opaque operation authorization in EACH scope.
 * It derives route/kind from current storage and checks operation ACL, session and
 * integration purpose/scope. It must never wrap browser facts or grant dispatch.
 */
export interface ProviderOperationProducer {
  load(scope: TransactionScope, authorization: unknown): Promise<CurrentProviderOperation>;
}
@Injectable()
export class ProviderOperationRegistration {
  private producer: ProviderOperationProducer | undefined;
  private sealed = false;
  register(producer: ProviderOperationProducer): void {
    if (this.producer || this.sealed) throw new ProviderAccountUnavailableError();
    this.producer = producer;
  }
  load(scope: TransactionScope, authorization: unknown): Promise<CurrentProviderOperation> {
    this.sealed = true;
    if (!this.producer) throw new ProviderAccountUnavailableError();
    return this.producer.load(scope, authorization);
  }
}
export interface ProviderOperationCapabilities {
  readonly route: ProviderOperationSnapshot;
  readonly configVersion: number;
  readonly resourceRevision: number;
  readonly availability:
    | 'observed'
    | 'unbound'
    | 'disabled'
    | 'disconnected'
    | 'unknown'
    | 'provider_unavailable'
    | 'invalid_observation';
  readonly fact: CapabilityFact;
  readonly byteLimit: ProviderMediaByteLimit;
  readonly maxTextCharacters: number | null;
}
/** Bounded facts only: support, numeric limit and availability are separate from permission.
 * No public HTTP route or dispatch permit. Subject-only upload does not call this port.
 */
export abstract class ProviderOperationCapabilitiesFacade {
  revalidate(
    _scope: TransactionScope,
    _authorization: unknown,
    _consumed: ProviderOperationCapabilities,
  ): Promise<void> {
    return Promise.reject(new DatabaseUnavailableError());
  }
  /** Owns preparation transaction; only successful commit creates a private handle. */
  abstract prepare(request: TransactionRequest, authorization: unknown): Promise<object>;
  /** Read-only provider observation outside the preparation transaction, once per handle. */
  abstract observe(prepared: unknown, signal: AbortSignal): Promise<object>;
  /** Fresh owning authorization and account revalidation; one-use observation.
   * The consumer uses these facts only within this checked scope before its effect.
   */
  abstract consume(
    scope: TransactionScope,
    authorization: unknown,
    observation: unknown,
  ): Promise<ProviderOperationCapabilities>;
}
