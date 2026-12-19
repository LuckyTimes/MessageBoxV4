import { workspaceRead } from './cabinet-credentials.js';
import { Injectable } from '@nestjs/common';
import { AccessFacade, AccessReadFacade } from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  ContactDetailsReader,
  canonicalContactDetailsId,
  type ContactDetailsSnapshot,
} from './contact-details.js';

@Injectable()
export class ReadContactDetailsOperation {
  constructor(
    private readonly access: AccessFacade,
    private readonly reads: AccessReadFacade,
    private readonly details: ContactDetailsReader,
  ) {}
  async execute(
    scope: TransactionScope,
    proof: unknown,
    contactId: string,
  ): Promise<ContactDetailsSnapshot | null> {
    const id = canonicalContactDetailsId(contactId);
    const read = workspaceRead(proof);
    const context = await this.access.resolveCurrentContext(scope, {
      kind: read.kind,
      proof: read.proof,
    });
    const plan = await this.reads.create(scope, context);
    const result = await this.details.find(scope, plan, id);
    if (read.kind === 'full_iframe') await read.current(scope);
    return result;
  }
}
