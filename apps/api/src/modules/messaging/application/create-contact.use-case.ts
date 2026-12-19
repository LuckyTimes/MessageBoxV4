import { DialogActionMutations } from './dialog-sessions.js';
import { workspaceKind } from './cabinet-credentials.js';
import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { LocalMutationSessionFacade, type LocalMutationHeaders } from '#modules/identity';
import { TransactionRunner } from '#platform/database/transaction-runner';
import type { TrustedTenantBinding } from '#platform/database/transaction-scope';
import { Contact, copyContactPhones } from '../domain/contact.entity.js';
import type { ContactSnapshot } from '../domain/contact.entity.js';
import { CreateContactOperation, type StagedContactInput } from './create-contact.operation.js';

export interface CreateContactCommand {
  readonly displayName: string;
  readonly phones: unknown;
  readonly groupId?: string | null;
}

function capture(command: CreateContactCommand, correlationId: string) {
  return Object.freeze({
    id: randomUUID(),
    displayName: command.displayName,
    phones: copyContactPhones(command.phones),
    ...(command.groupId === undefined ? {} : { groupId: command.groupId }),
    auditId: randomUUID(),
    correlationId,
    occurredAt: new Date().toISOString(),
  });
}

function stage(binding: TrustedTenantBinding, captured: ReturnType<typeof capture>) {
  return Object.freeze({
    binding,
    contact: Contact.create({
      id: captured.id,
      tenantId: binding.tenantId,
      displayName: captured.displayName,
      phones: captured.phones,
      groupId: null,
    }).snapshot(),
    auditId: captured.auditId,
    correlationId: captured.correlationId,
    occurredAt: captured.occurredAt,
    ...(captured.groupId === undefined ? {} : { groupId: captured.groupId }),
  });
}

@Injectable()
export class CreateContactUseCase {
  constructor(
    @Inject(DialogActionMutations) private readonly mutations: LocalMutationSessionFacade,
    private readonly transactions: TransactionRunner,
    private readonly operation: CreateContactOperation,
  ) {}

  async execute(
    headers: LocalMutationHeaders,
    command: CreateContactCommand,
    correlationId: string,
  ): Promise<ContactSnapshot> {
    const originalHeaders = Object.freeze({ ...headers });
    const kind = workspaceKind(originalHeaders);
    const captured = capture(command, correlationId);
    const intent = await this.mutations.prepare(originalHeaders);
    try {
      const binding = this.mutations.resolve(intent);
      return await this.run(intent, stage(binding, captured), kind);
    } finally {
      this.mutations.finish(intent);
    }
  }

  private run(
    intent: object,
    input: StagedContactInput,
    kind: ReturnType<typeof workspaceKind>,
  ): Promise<ContactSnapshot> {
    const proof = this.mutations.proof(intent);
    const tenantId = input.binding.tenantId;
    return this.transactions.run(
      {
        admission: proof,
        operationId: 'contact:create',
        locks: [
          {
            rank: 10,
            namespace: 'tenant-authority',
            tenantId,
            resourceId: tenantId,
            mode: 'shared',
          },
          {
            rank: 30,
            namespace: 'messaging-subject',
            tenantId,
            resourceId: input.contact.id,
            mode: 'exclusive',
          },
        ],
      },
      async (scope) => {
        const contact = await this.operation.execute(scope, proof, input, kind);
        await this.mutations.revalidate(scope, intent);
        return contact;
      },
    );
  }
}
