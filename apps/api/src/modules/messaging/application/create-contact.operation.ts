import { Injectable } from '@nestjs/common';
import type { TransactionScope, TrustedTenantBinding } from '#platform/database/transaction-scope';
import { AuditFacade } from '#modules/audit';
import { AccessFacade, ContactGroupGrantFacade } from '#modules/access';
import { Contact } from '../domain/contact.entity.js';
import type { ContactSnapshot } from '../domain/contact.entity.js';
import { ContactRepository } from './contact.repository.js';

export interface StagedContactInput {
  readonly contact: ContactSnapshot;
  readonly binding: TrustedTenantBinding;
  readonly auditId: string;
  readonly correlationId: string;
  readonly occurredAt: string;
  readonly groupId?: string | null;
}

/** Internal stage; the caller owns the admitted transaction and commit outcome. */
@Injectable()
export class CreateContactOperation {
  constructor(
    private readonly access: AccessFacade,
    private readonly groups: ContactGroupGrantFacade,
    private readonly contacts: ContactRepository,
    private readonly audit: AuditFacade,
  ) {}

  async execute(
    scope: TransactionScope,
    proof: unknown,
    input: StagedContactInput,
    kind: 'local_cookie' | 'full_iframe' = 'local_cookie',
  ): Promise<ContactSnapshot> {
    const context = await this.access.resolveCurrentContext(scope, { kind, proof });
    const grant = await this.groups.authorize(scope, context, input);
    return this.save(scope, input, grant);
  }

  async executeBinding(
    scope: TransactionScope,
    context: unknown,
    input: StagedContactInput & Readonly<{ sourceResource: object }>,
  ): Promise<ContactSnapshot> {
    const grant = await this.groups.authorizeBinding(scope, context, input.sourceResource);
    return this.save(scope, input, grant);
  }

  private async save(
    scope: TransactionScope,
    input: StagedContactInput,
    grant: object,
  ): Promise<ContactSnapshot> {
    const checked = await this.groups.revalidate(scope, grant);
    const contact = Contact.create({
      ...input.contact,
      tenantId: scope.tenantId,
      groupId: checked.groupId,
    });
    const saved = await this.contacts.create(scope, contact);
    await this.audit.execute(scope, input.binding, {
      schemaVersion: 1,
      id: input.auditId,
      tenantId: scope.tenantId,
      actorId: checked.authority.actorUserId,
      entityId: saved.snapshot().id,
      correlationId: input.correlationId,
      occurredAt: input.occurredAt,
      action: 'contact.create',
      level: 'info',
      outcome: 'completed',
      reason: 'none',
    });
    await this.groups.revalidate(scope, grant);
    return saved.snapshot();
  }
}
