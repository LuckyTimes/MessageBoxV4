import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  TenantInfrastructureFacade,
  TenantInfrastructureRegistration,
  type InfrastructureProducer,
  type InfrastructureIssuer,
  type InfrastructureFacts,
  type InfrastructureUse,
} from '#modules/access';
import { WorkspaceFacade } from '#modules/workspaces';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import { AttachmentAuthority, type AttachmentAuthorization } from './attachment-authority.js';

interface StorageEntry {
  readonly authorization: AttachmentAuthorization;
  readonly id: string;
  readonly use: InfrastructureUse;
}
@Injectable()
export class AttachmentStorageProducer implements InfrastructureProducer {
  private issuer: InfrastructureIssuer | undefined;
  private readonly entries = new WeakMap<TransactionScope, Map<string, StorageEntry>>();
  constructor(
    private readonly authority: AttachmentAuthority,
    private readonly workspaces: WorkspaceFacade,
    registration: TenantInfrastructureRegistration,
    private readonly infrastructure: TenantInfrastructureFacade,
  ) {
    registration.registerProducer(this);
  }
  bindIssuer(issuer: InfrastructureIssuer): void {
    if (this.issuer) throw new DatabaseUnavailableError();
    this.issuer = issuer;
  }
  async resolve(
    scope: TransactionScope,
    authorization: AttachmentAuthorization,
    id: string,
  ): Promise<string> {
    if (!this.issuer) throw new DatabaseUnavailableError();
    let entries = this.entries.get(scope);
    if (!entries) {
      entries = new Map();
      this.entries.set(scope, entries);
    }
    const reference = randomUUID();
    entries.set(reference, { authorization, id, use: 'write' });
    const facts = await this.requireCurrent(scope, reference, 'write');
    const proof = this.issuer.issue(scope, reference, facts);
    const handle = await this.infrastructure.resolve(scope, authorization.context, proof, {
      kind: 'storage',
      localId: id,
      use: 'write',
    });
    return (await this.infrastructure.revalidate(scope, handle)).key;
  }
  async requireCurrent(
    scope: TransactionScope,
    reference: string,
    use: InfrastructureUse,
  ): Promise<InfrastructureFacts> {
    const entry = this.entries.get(scope)?.get(reference);
    if (entry?.use !== use) throw new DatabaseUnavailableError();
    const current = await this.authority.revalidate(scope, entry.authorization);
    const workspace = await this.workspaces.requireActive(scope);
    const resource = current.permission.resource;
    return Object.freeze({
      binding: 'subject',
      kind: 'storage',
      localId: entry.id,
      use,
      tenantId: resource.tenantId,
      actorUserId: current.permission.actorUserId,
      namespaceId: workspace.namespaceId,
      configRevision: workspace.lifecycleRevision,
      resourceRevision: resource.subjectVersion,
      projectionScope: current.permission.action,
      subjectId: resource.subjectId,
      subjectGeneration: resource.dialogGeneration,
    });
  }
}
