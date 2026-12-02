import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { z } from 'zod';
import { MessageBoxSubjectVersion, MessageBoxUuid } from '@app/contracts';
import { AccessFacade, AccessReadFacade } from '#modules/access';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ContactCardReader, type ContactCard } from '../../application/contact.facade.js';
import { Contact, InvalidContactError } from '../../domain/contact.entity.js';
import { decodeStoredContactPhones } from '../../domain/contact-json.decoder.js';
import { currentSubjectAccess } from './contact-list.query.js';
import { contacts } from './contacts.table.js';
import { subjects } from './subjects.table.js';

const card = z.strictObject({
  id: MessageBoxUuid,
  displayName: z.string(),
  phones: z.string(),
  subjectVersion: MessageBoxSubjectVersion,
});
function restoreCard(value: unknown, tenantId: string): ContactCard {
  const parsed = card.safeParse(value);
  if (!parsed.success) throw new DatabaseUnavailableError();
  const data = parsed.data;
  try {
    const snapshot = Contact.restore({
      ...data,
      phones: decodeStoredContactPhones(data.phones),
      tenantId,
      groupId: null,
    }).snapshot();
    return Object.freeze({
      id: data.id,
      displayName: data.displayName,
      phones: snapshot.phones,
      subjectVersion: data.subjectVersion,
    });
  } catch (error: unknown) {
    if (
      error instanceof TypeError ||
      error instanceof SyntaxError ||
      error instanceof InvalidContactError
    )
      throw new DatabaseUnavailableError();
    throw error;
  }
}
@Injectable()
export class PostgresContactCardReader extends ContactCardReader {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
    private readonly access: AccessFacade,
    private readonly reads: AccessReadFacade,
  ) {
    super();
  }

  async find(
    scope: TransactionScope,
    plan: unknown,
    contactId: string,
  ): Promise<ContactCard | null> {
    const id = MessageBoxUuid.safeParse(contactId);
    if (!id.success) throw new InvalidContactError();
    const target = id.data.toLowerCase();
    const facts = await this.reads.revalidate(scope, plan);
    const binding = this.assertRead(scope, target);
    const rows = await this.database
      .resolve(scope, binding)
      .select({
        id: subjects.id,
        displayName: subjects.displayName,
        phones: sql<string>`${contacts.phones}::text`,
        subjectVersion: subjects.version,
      })
      .from(subjects)
      .innerJoin(
        contacts,
        and(eq(contacts.tenantId, subjects.tenantId), eq(contacts.id, subjects.id)),
      )
      .where(
        and(
          eq(subjects.tenantId, scope.tenantId),
          eq(subjects.id, target),
          eq(subjects.kind, 'contact'),
          currentSubjectAccess(facts),
        ),
      )
      .limit(1);
    await this.reads.revalidate(scope, plan);
    this.assertRead(scope, target);
    return rows[0] ? restoreCard(rows[0], scope.tenantId) : null;
  }

  async findCurrent(
    scope: TransactionScope,
    proof: unknown,
    contactId: string,
  ): Promise<ContactCard | null> {
    const context = await this.access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
    const plan = await this.reads.create(scope, context);
    return this.find(scope, plan, contactId);
  }

  private assertRead(scope: TransactionScope, subjectId: string) {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: subjectId,
      mode: 'shared',
    });
    return binding;
  }
}
