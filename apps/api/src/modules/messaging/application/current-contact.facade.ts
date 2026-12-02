import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { LocalAuthenticationFacade } from '#modules/identity';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { Contact } from '../domain/contact.entity.js';
import {
  ContactFacade,
  ContactCardReader,
  type ContactCard,
  type CreateContactCard,
} from './contact.facade.js';
import { CreateContactOperation } from './create-contact.operation.js';

@Injectable()
export class CurrentContactFacade extends ContactFacade {
  constructor(
    private readonly authentication: LocalAuthenticationFacade,
    private readonly creation: CreateContactOperation,
    private readonly cards: ContactCardReader,
  ) {
    super();
  }

  find(scope: TransactionScope, plan: unknown, contactId: string): Promise<ContactCard | null> {
    return this.cards.find(scope, plan, contactId);
  }

  async create(
    scope: TransactionScope,
    proof: unknown,
    command: CreateContactCard,
  ): Promise<ContactCard> {
    const binding = this.authentication.resolve(proof);
    const contact = Contact.create({
      id: command.contactId,
      tenantId: binding.tenantId,
      displayName: command.displayName,
      phones: command.phones,
      groupId: null,
    }).snapshot();
    // Capture nested JSON, target group and audit inputs before any stage can await.
    const input = Object.freeze({
      contact,
      binding,
      auditId: randomUUID(),
      correlationId: command.correlationId,
      occurredAt: new Date().toISOString(),
      ...(command.groupId === undefined ? {} : { groupId: command.groupId }),
    });
    await this.creation.execute(scope, proof, input);
    const result = await this.cards.findCurrent(scope, proof, contact.id);
    if (result?.id !== contact.id) throw new DatabaseUnavailableError();
    return result;
  }
}
