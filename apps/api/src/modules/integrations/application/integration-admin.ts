import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import {
  MessageBoxUuid,
  MessageBoxIntegrationOrigin,
  MessageBoxCreateIntegrationRequest,
  MessageBoxUpdateIntegrationRequest,
  MessageBoxIntegrationVersionRequest,
  MessageBoxIntegrationParams,
  MessageBoxIntegrationMappingParams,
  MessageBoxIntegrationQuery,
  MessageBoxPutIntegrationMappingRequest,
} from '@app/contracts';
import { AuditFacade, type AuditAction } from '#modules/audit';
import { TransactionRunner, DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  IntegrationDeniedError,
  IntegrationInvalidError,
  IntegrationMissingError,
  IntegrationConflictError,
  nextIntegration,
  requireEnabledConfiguration,
  projectIntegration,
  projectMapping,
  type IntegrationState,
  type IntegrationMapping,
  type IntegrationCommand,
} from '../domain/integration-admin.js';

import {
  IntegrationAdminFacade,
  IntegrationAdminRepository,
  IntegrationAuthority,
  type IntegrationTrustRequest,
  type IntegrationTrust,
} from './integration-admin.port.js';
@Injectable()
export class CurrentIntegrationAdmin extends IntegrationAdminFacade {
  constructor(
    private readonly runner: TransactionRunner,
    private readonly repository: IntegrationAdminRepository,
    private readonly authority: IntegrationAuthority,
    private readonly audit: AuditFacade,
  ) {
    super();
  }
  async execute(
    scope: TransactionScope,
    proof: unknown,
    command: IntegrationCommand,
  ): Promise<unknown> {
    const input = parseCommand(command);
    this.binding(scope, isRead(input) ? 'shared' : 'exclusive');
    await this.authority.current().requireAdmin(scope, proof);
    const result = await this.perform(scope, input);
    await this.authority.current().requireAdmin(scope, proof);
    this.binding(scope, isRead(input) ? 'shared' : 'exclusive');
    return result;
  }
  private async perform(scope: TransactionScope, input: IntegrationCommand): Promise<unknown> {
    if (input.operation === 'list') {
      const rows = await this.repository.list(scope, input);
      return page(rows.map(projectIntegration), input.limit);
    }
    if (input.operation === 'create') return this.create(scope, input);
    const state = await this.require(scope, input.id);
    if (input.operation === 'read') return projectIntegration(state);
    if (input.operation === 'mappings') {
      const rows = await this.repository.mappings(scope, input.id, input);
      return page(rows.map(projectMapping), input.limit);
    }
    return this.change(scope, state, input);
  }
  private async create(
    scope: TransactionScope,
    input: Extract<IntegrationCommand, { operation: 'create' }>,
  ) {
    this.repository.validate(input.config);
    if (await this.repository.find(scope, input.id)) throw new IntegrationConflictError();
    const secret = this.repository.secret();
    const state: IntegrationState = {
      id: input.id,
      tenantId: scope.tenantId,
      config: input.config,
      enabled: false,
      deleted: false,
      revision: 1,
      tokenHash: secret.hash,
    };
    await this.repository.save(scope, state, null);
    await this.record(scope, 'integration.create', state.id);
    return { integration: projectIntegration(state), secret: secret.raw };
  }
  private async change(
    scope: TransactionScope,
    current: IntegrationState,
    input: Exclude<IntegrationCommand, { operation: 'list' | 'read' | 'create' | 'mappings' }>,
  ): Promise<unknown> {
    let state = nextIntegration(current, input.expectedRevision);
    let secret: Readonly<{ raw: string; hash: string }> | undefined;
    switch (input.operation) {
      case 'update':
        this.repository.validate(input.config);
        if (input.enabled) requireEnabledConfiguration(input.config);
        state = { ...state, config: input.config, enabled: input.enabled };
        break;
      case 'rotate':
        secret = this.repository.secret();
        state = { ...state, tokenHash: secret.hash };
        break;
      case 'delete':
        state = { ...state, enabled: false, deleted: true };
        break;
      case 'put_mapping':
      case 'delete_mapping':
        return this.changeMapping(scope, state, input);
    }
    await this.repository.save(scope, state, current.revision);
    await this.record(scope, action(input.operation), state.id);
    return secret
      ? { integration: projectIntegration(state), secret: secret.raw }
      : projectIntegration(state);
  }
  private async changeMapping(
    scope: TransactionScope,
    state: IntegrationState,
    input: Extract<IntegrationCommand, { operation: 'put_mapping' | 'delete_mapping' }>,
  ) {
    const existing = await this.repository.mapping(scope, state.id, input.mappingId);
    if (existing?.deleted) throw new IntegrationMissingError();
    let mapping: IntegrationMapping;
    if (input.operation === 'delete_mapping') {
      if (!existing) throw new IntegrationMissingError();
      mapping = { ...existing, enabled: false, deleted: true, revision: existing.revision + 1 };
    } else {
      mapping = await this.putMapping(scope, state.id, input, existing);
    }
    await this.repository.saveMapping(scope, mapping, existing?.revision ?? null);
    await this.repository.save(scope, state, input.expectedRevision);
    if (input.operation === 'put_mapping')
      await this.authority.current().requireUser(scope, input.userId);
    await this.record(
      scope,
      input.operation === 'put_mapping' ? 'mapping.update' : 'mapping.delete',
      mapping.id,
    );
    return { integration: projectIntegration(state), mapping: projectMapping(mapping) };
  }
  private async putMapping(
    scope: TransactionScope,
    integrationId: string,
    input: Extract<IntegrationCommand, { operation: 'put_mapping' }>,
    existing: IntegrationMapping | null,
  ): Promise<IntegrationMapping> {
    await this.authority.current().requireUser(scope, input.userId);
    const duplicate = await this.repository.subject(scope, integrationId, input.subject);
    if (duplicate && duplicate.id !== input.mappingId) throw new IntegrationConflictError();
    return {
      id: input.mappingId,
      tenantId: scope.tenantId,
      integrationId,
      subject: input.subject,
      userId: input.userId,
      enabled: input.enabled,
      deleted: false,
      revision: (existing?.revision ?? 0) + 1,
    };
  }
  async resolve(
    scope: TransactionScope,
    input: IntegrationTrustRequest,
  ): Promise<IntegrationTrust> {
    const request = parseTrust(input);
    this.binding(scope, 'shared');
    const state = await this.require(scope, request.id);
    this.requireTrustConfiguration(state, request);
    const mapping = await this.repository.subject(scope, state.id, request.subject);
    if (!mapping || mapping.deleted || !mapping.enabled) throw new IntegrationDeniedError();
    await this.authority.current().requireUser(scope, mapping.userId);
    this.binding(scope, 'shared');
    return {
      integrationId: state.id,
      revision: state.revision,
      mappingId: mapping.id,
      mappingRevision: mapping.revision,
      userId: mapping.userId,
      config: structuredClone(state.config),
    };
  }
  private requireTrustConfiguration(
    state: IntegrationState,
    request: IntegrationTrustRequest,
  ): void {
    if (
      !state.enabled ||
      !this.repository.matches(request.secret, state.tokenHash) ||
      !state.config.origins.includes(request.origin)
    )
      throw new IntegrationDeniedError();
    requireEnabledConfiguration(state.config);
    if (
      !(request.purpose === 'cabinet' ? state.config.cabinetAudience : state.config.dialogAudience)
    )
      throw new IntegrationDeniedError();
  }
  private async require(scope: TransactionScope, id: string): Promise<IntegrationState> {
    const state = await this.repository.find(scope, id);
    if (!state || state.deleted) throw new IntegrationMissingError();
    return state;
  }
  private binding(scope: TransactionScope, mode: 'shared' | 'exclusive') {
    return this.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode,
    });
  }
  private async record(scope: TransactionScope, eventAction: AuditAction, entityId: string) {
    const binding = this.binding(scope, 'exclusive');
    const outcome = await this.audit.execute(scope, binding, {
      schemaVersion: 1,
      id: randomUUID(),
      tenantId: binding.tenantId,
      actorId: binding.actorId,
      entityId,
      correlationId: scope.operationId,
      occurredAt: new Date().toISOString(),
      action: eventAction,
      level: 'info',
      outcome: 'completed',
      reason: 'none',
    });
    if (outcome !== 'staged' && outcome !== 'duplicate_staged')
      throw new DatabaseUnavailableError();
  }
}
function isRead(input: IntegrationCommand): boolean {
  return ['list', 'read', 'mappings'].includes(input.operation);
}
function action(operation: 'update' | 'rotate' | 'delete'): AuditAction {
  return (
    {
      update: 'integration.update',
      rotate: 'integration.rotate',
      delete: 'integration.delete',
    } as const
  )[operation];
}
function page<T extends { id: string }>(rows: readonly T[], limit: number) {
  return {
    items: rows.slice(0, limit),
    nextAfter: rows.length > limit ? (rows[limit - 1]?.id ?? null) : null,
  };
}

const commandSchema = z.discriminatedUnion('operation', [
  MessageBoxIntegrationQuery.extend({ operation: z.literal('list') }),
  MessageBoxIntegrationParams.extend({ operation: z.literal('read') }),
  MessageBoxIntegrationQuery.extend({ operation: z.literal('mappings'), id: MessageBoxUuid }),
  MessageBoxCreateIntegrationRequest.extend({ operation: z.literal('create') }),
  MessageBoxUpdateIntegrationRequest.extend({ operation: z.literal('update'), id: MessageBoxUuid }),
  MessageBoxIntegrationVersionRequest.extend({
    operation: z.enum(['rotate', 'delete']),
    id: MessageBoxUuid,
  }),
  MessageBoxPutIntegrationMappingRequest.extend({
    operation: z.literal('put_mapping'),
    id: MessageBoxUuid,
    mappingId: MessageBoxUuid,
  }),
  MessageBoxIntegrationMappingParams.extend({
    operation: z.literal('delete_mapping'),
    expectedRevision: z
      .number()
      .int()
      .positive()
      .max(Number.MAX_SAFE_INTEGER - 1),
  }),
]);
function parseCommand(input: unknown): IntegrationCommand {
  const result = commandSchema.safeParse(input);
  if (!result.success) throw new IntegrationInvalidError();
  return result.data;
}

const trustSchema = z.strictObject({
  id: MessageBoxUuid,
  secret: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  subject: z.string().min(1).max(512),
  origin: MessageBoxIntegrationOrigin,
  purpose: z.enum(['cabinet', 'dialog']),
});
function parseTrust(input: unknown): IntegrationTrustRequest {
  const result = trustSchema.safeParse(input);
  if (!result.success) throw new IntegrationDeniedError();
  return result.data;
}
