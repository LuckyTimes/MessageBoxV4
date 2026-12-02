import { createHash } from 'node:crypto';
import { Injectable, type OnModuleInit } from '@nestjs/common';
import { AttachmentsFacade } from '#modules/media';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import { AccessFacade } from '#modules/access';
import {
  ProviderOperationRegistration,
  ProviderOperationCapabilitiesFacade,
  type ProviderOperationProducer,
  type ProviderOperationCapabilities,
  type CurrentProviderOperation,
  type ProviderOperationSnapshot,
} from '#modules/connections';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  OutgoingCommandPolicy,
  OutgoingAccountPolicy,
  type OutgoingAccess,
  observedVoiceLimits,
  type ObservedVoiceLimits,
} from './outgoing-command-policy.js';
import { DialogCommandConflictError } from '../domain/dialog-command.js';
import type { TransactionRequest } from '#platform/database/transaction-runner';
import type { OutgoingAttachmentLockPlan } from './outgoing-command-planning.js';
import { OutgoingCommandRepository } from './outgoing-command.repository.js';
import { OutgoingAttachmentPlanning } from './outgoing-attachment-planning.js';
import type { OutgoingPayloadContext } from './outgoing-command-payload.js';
import { outgoingLocks, type OutgoingExecution } from './outgoing-command-planning.js';

type AttachmentOperation = ProviderOperationSnapshot['operation'];

interface AttachmentCommand {
  readonly proof: unknown;
  readonly staged: OutgoingExecution;
}
interface Authorization extends AttachmentCommand {
  readonly operation: AttachmentOperation;
}
export interface OutgoingOperationObservation {
  readonly operation: AttachmentOperation;
  readonly authorization: object;
  readonly observation: object;
}

@Injectable()
export class OutgoingOperationResource {
  private readonly contexts = new WeakMap<
    TransactionScope,
    WeakMap<OutgoingExecution, OutgoingAccess>
  >();
  constructor(
    private readonly policy: OutgoingCommandPolicy,
    private readonly accounts: OutgoingAccountPolicy,
    private readonly repository: OutgoingCommandRepository,
    private readonly access: AccessFacade,
  ) {}
  async open(scope: TransactionScope, entry: AttachmentCommand): Promise<OutgoingAccess> {
    let contexts = this.contexts.get(scope);
    if (!contexts) {
      contexts = new WeakMap();
      this.contexts.set(scope, contexts);
    }
    let bound = contexts.get(entry.staged);
    if (!bound) {
      bound = await this.policy.open(scope, entry.proof);
      contexts.set(entry.staged, bound);
    }
    if (
      bound.tenantId !== entry.staged.identity.tenantId ||
      bound.actorId !== entry.staged.identity.actorUserId
    )
      throw new DatabaseUnavailableError();
    return bound;
  }
  async load(scope: TransactionScope, entry: Authorization): Promise<CurrentProviderOperation> {
    const { staged } = entry,
      command = staged.command;
    const bound = await this.open(scope, entry);
    const stored = await this.policy.find(scope, staged.identity);
    const loaded =
      stored === null
        ? await this.policy.requireNew(scope, bound, command)
        : await this.policy.current(scope, bound, command.subjectId);
    this.requireLedger(staged, stored);
    const account =
      stored === null
        ? await this.accounts.currentForAttachment(scope, bound, command)
        : await this.accounts.current(scope, command.accountId);
    const route = await this.repository.route(scope, command);
    if (!route || route.kind === 'unknown') throw new DatabaseUnavailableError();
    const projection = await this.access.currentProjection(scope, bound.context);
    return Object.freeze({
      context: bound.context,
      authorityRevision: createHash('sha256')
        .update(
          JSON.stringify([
            'outgoing:' + entry.operation + ':v1',
            staged.identity,
            staged.requestHash,
            staged.credentialBindingHash,
            projection,
          ]),
        )
        .digest('hex'),
      snapshot: Object.freeze({
        tenantId: bound.tenantId,
        actorId: bound.actorId,
        subjectId: loaded.subject.id,
        conversationId: route.conversationId,
        accountId: route.accountId,
        provider: account.provider,
        accountGeneration: account.accountGeneration,
        subjectVersion: loaded.subject.version,
        assignmentVersion: loaded.subject.assignmentVersion,
        dialogGeneration: loaded.subject.dialogGeneration,
        sessionId: command.sessionId,
        chatKind: route.kind,
        direction: 'outgoing',
        operation: entry.operation,
      }),
    });
  }
  private requireLedger(
    staged: OutgoingExecution,
    stored: Awaited<ReturnType<OutgoingCommandPolicy['find']>>,
  ): void {
    if (
      stored !== null &&
      (stored.operation !== 'send' ||
        stored.requestHash !== staged.requestHash ||
        stored.result.kind !== 'outgoing' ||
        stored.subjectId !== staged.command.subjectId)
    )
      throw new DialogCommandConflictError();
  }
}
/** Only this fixed owning producer can issue nonserializable operation authorizations. */
@Injectable()
export class OutgoingOperationProducer implements ProviderOperationProducer, OnModuleInit {
  private readonly authorizations = new WeakMap<object, Authorization>();
  constructor(
    private readonly registration: ProviderOperationRegistration,
    private readonly resources: OutgoingOperationResource,
    private readonly media: AttachmentsFacade,
  ) {}
  onModuleInit(): void {
    this.registration.register(this);
  }
  issue(entry: Authorization): object {
    const token = Object.freeze({});
    this.authorizations.set(token, entry);
    return token;
  }
  adopt(token: object, proof: unknown): void {
    const entry = this.authorizations.get(token);
    if (!entry) throw new DatabaseUnavailableError();
    this.authorizations.set(token, { ...entry, proof });
  }
  finish(token: object): void {
    this.authorizations.delete(token);
  }
  async operation(
    scope: TransactionScope,
    entry: AttachmentCommand,
  ): Promise<AttachmentOperation | undefined> {
    const bound = await this.resources.open(scope, entry),
      command = entry.staged.command;
    const id = command.attachmentIds[0];
    if (!id || command.attachmentIds.length !== 1) throw new DatabaseUnavailableError();
    const row = await this.media.find(
      scope,
      {
        tenantId: bound.tenantId,
        uploaderId: bound.actorId,
        subjectId: command.subjectId,
        sessionId: command.sessionId,
        generation: command.dialogGeneration,
        assignmentVersion: command.expectedAssignmentVersion,
      },
      id,
    );
    if (row.state !== 'uploaded') return undefined;
    return row.kind === 'document' ? 'message.document' : 'message.voice';
  }
  async load(scope: TransactionScope, authorization: unknown): Promise<CurrentProviderOperation> {
    const entry =
      typeof authorization === 'object' && authorization !== null
        ? this.authorizations.get(authorization)
        : undefined;
    if (!entry || (await this.operation(scope, entry)) !== entry.operation)
      throw new DatabaseUnavailableError();
    return this.resources.load(scope, entry);
  }
}
@Injectable()
export class OutgoingOperationPreparation {
  constructor(
    private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
    private readonly attachments: OutgoingAttachmentPlanning,
    private readonly producer: OutgoingOperationProducer,
  ) {}
  discover(
    headers: LocalMutationHeaders,
    staged: OutgoingExecution,
  ): Promise<OutgoingAttachmentLockPlan> {
    return this.attachments.discover(headers, staged);
  }
  request(proof: unknown, staged: OutgoingExecution): TransactionRequest {
    return {
      admission: proof,
      operationId: 'outgoing-capabilities:' + staged.result.intentId,
      locks: outgoingLocks(staged),
      dbOnlyAttempts: 1 as const,
    };
  }
  async operation(
    headers: LocalMutationHeaders,
    staged: OutgoingExecution,
  ): Promise<AttachmentOperation | undefined> {
    return this.withProof(headers, (proof) =>
      this.transactions.run(this.request(proof, staged), (scope) =>
        this.producer.operation(scope, { proof, staged }),
      ),
    );
  }
  async withProof<T>(
    headers: LocalMutationHeaders,
    work: (proof: object) => Promise<T>,
  ): Promise<T> {
    const intent = await this.mutations.prepare(headers);
    try {
      return await work(this.mutations.proof(intent));
    } finally {
      this.mutations.finish(intent);
    }
  }
}
@Injectable()
export class OutgoingOperationCapabilities {
  private readonly voiceObservations = new WeakMap<object, ProviderOperationCapabilities>();
  constructor(
    private readonly preparations: OutgoingOperationPreparation,
    private readonly capabilities: ProviderOperationCapabilitiesFacade,
    private readonly producer: OutgoingOperationProducer,
  ) {}
  discover(
    headers: LocalMutationHeaders,
    staged: OutgoingExecution,
  ): Promise<OutgoingAttachmentLockPlan> {
    return this.preparations.discover(headers, staged);
  }
  async observe(
    headers: LocalMutationHeaders,
    acceptingProof: unknown,
    staged: OutgoingExecution,
  ): Promise<OutgoingOperationObservation | undefined> {
    if (staged.command.attachmentIds.length === 0) return undefined;
    const operation = await this.preparations.operation(headers, staged);
    if (!operation) return undefined;
    const authorization = this.producer.issue({ proof: acceptingProof, staged, operation });
    try {
      const prepared = await this.preparations.withProof(headers, (proof) => {
        this.producer.adopt(authorization, proof);
        return this.capabilities.prepare(this.preparations.request(proof, staged), authorization);
      });
      // Identity mutation proofs belong to one SQL scope. Observation has no open SQL;
      // consume uses the untouched accepting proof and original captured credential.
      this.producer.adopt(authorization, acceptingProof);
      const observation = await this.capabilities.observe(prepared, AbortSignal.timeout(5000));
      return Object.freeze({ operation, authorization, observation });
    } catch (error) {
      this.producer.finish(authorization);
      throw error;
    }
  }
  async voiceLimits(
    scope: TransactionScope,
    context: OutgoingPayloadContext,
    operation: OutgoingOperationObservation,
  ): Promise<ObservedVoiceLimits> {
    const { authorization, observation } = operation;
    let facts = this.voiceObservations.get(observation);
    if (facts) {
      await this.capabilities.revalidate(scope, authorization, facts);
    } else {
      facts = await this.capabilities.consume(scope, authorization, observation);
      this.voiceObservations.set(observation, facts);
    }
    return observedVoiceLimits(context, facts);
  }
  finish(operation: OutgoingOperationObservation | undefined): void {
    if (operation) this.producer.finish(operation.authorization);
  }
}
