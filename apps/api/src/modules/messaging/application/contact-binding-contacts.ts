import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { AccessReadFacade } from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { Contact } from '../domain/contact.entity.js';
import { ContactCardReader } from './contact.facade.js';
import { CreateContactOperation } from './create-contact.operation.js';
import { SessionStateReader } from './session-state.facade.js';
import type { BindingCreation, ContactBindingResponse } from './contact-binding.js';

@Injectable()
export class ContactBindingContacts {
  constructor(
    private readonly creation: CreateContactOperation,
    private readonly cards: ContactCardReader,
    private readonly states: SessionStateReader,
    private readonly reads: AccessReadFacade,
  ) {}
  async create(scope: TransactionScope, context: unknown, input: BindingCreation): Promise<void> {
    const target = input.execution.command.target;
    if (target.kind !== 'new') return;
    const contact = Contact.create({
      id: input.execution.targetSubjectId,
      tenantId: scope.tenantId,
      displayName: target.displayName,
      phones: target.phones,
      groupId: input.sourceGroupId,
    }).snapshot();
    await this.creation.executeBinding(scope, context, {
      contact,
      binding: input.binding,
      auditId: randomUUID(),
      correlationId: input.execution.sourceIntentId,
      occurredAt: new Date().toISOString(),
      groupId: input.sourceGroupId,
      sourceResource: input.sourceResource,
    });
  }
  async response(
    scope: TransactionScope,
    context: unknown,
    outcome: Readonly<{ conversationId: string; targetSubjectId: string; targetVersion: number }>,
  ): Promise<ContactBindingResponse> {
    const plan = await this.reads.create(scope, context);
    const current = await this.states.find(scope, plan, outcome.targetSubjectId);
    if (current === null) return Object.freeze({ status: 'access_revoked' });
    const contact = await this.cards.find(scope, plan, outcome.targetSubjectId);
    await this.reads.revalidate(scope, plan);
    if (contact === null) return Object.freeze({ status: 'access_revoked' });
    return Object.freeze({
      status: 'bound',
      outcome: Object.freeze({ ...outcome }),
      current,
      contact,
    });
  }
}
