import { Inject, Injectable } from '@nestjs/common';
import { and, eq, sql } from 'drizzle-orm';
import { DATABASE, TenantDatabase } from '#platform/database/transaction';
import type { DatabaseConnection } from '#platform/database/transaction';
import { DatabaseUnavailableError, TransactionRunner } from '#platform/database/transaction-runner';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ContactRepository } from '../../application/contact.repository.js';
import { Contact, InvalidContactError } from '../../domain/contact.entity.js';
import { decodeStoredContactPhones } from '../../domain/contact-json.decoder.js';
import { encodeContactJson } from '../../domain/contact-json.encoder.js';
import { restoreContact, type ContactRow } from './contact.mapper.js';
import { subjects } from './subjects.table.js';
import { contacts } from './contacts.table.js';

function restoreStoredContact(
  row: Omit<ContactRow, 'phones'> & { readonly phones: string },
): Contact {
  try {
    return restoreContact({ ...row, phones: decodeStoredContactPhones(row.phones) });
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
export class DrizzleContactRepository extends ContactRepository {
  constructor(
    private readonly transactions: TransactionRunner,
    @Inject(DATABASE) private readonly database: TenantDatabase,
  ) {
    super();
  }

  async create(scope: TransactionScope, contact: Contact): Promise<Contact> {
    const value = contact.snapshot();
    const database = this.connection(scope);
    if (value.tenantId !== scope.tenantId) throw new DatabaseUnavailableError();
    this.transactions.assertActive(scope, {
      rank: 30,
      namespace: 'messaging-subject',
      tenantId: scope.tenantId,
      resourceId: value.id,
      mode: 'exclusive',
    });
    const insertedSubjects = await database
      .insert(subjects)
      .values({
        id: value.id,
        tenantId: value.tenantId,
        kind: 'contact',
        displayName: value.displayName,
        currentGroupId: value.groupId,
      })
      .returning({ id: subjects.id });
    if (insertedSubjects.length !== 1) throw new DatabaseUnavailableError();
    const insertedContacts = await database
      .insert(contacts)
      .values({
        id: value.id,
        tenantId: value.tenantId,
        phones: sql`${encodeContactJson(value.phones)}::jsonb`,
      })
      .returning({ id: contacts.id });
    if (insertedContacts.length !== 1) throw new DatabaseUnavailableError();
    this.connection(scope);
    const saved = await this.find(scope, value.id);
    if (!saved) throw new DatabaseUnavailableError();
    return saved;
  }

  async find(scope: TransactionScope, subjectId: string): Promise<Contact | null> {
    const database = this.connection(scope);
    const [row] = await database
      .select({
        id: subjects.id,
        tenantId: subjects.tenantId,
        displayName: subjects.displayName,
        currentGroupId: subjects.currentGroupId,
        phones: sql<string>`${contacts.phones}::text`,
      })
      .from(subjects)
      .innerJoin(
        contacts,
        and(eq(contacts.tenantId, subjects.tenantId), eq(contacts.id, subjects.id)),
      )
      .where(
        and(
          eq(subjects.tenantId, scope.tenantId),
          eq(subjects.id, subjectId),
          eq(subjects.kind, 'contact'),
        ),
      )
      .limit(1);
    this.connection(scope);
    return row ? restoreStoredContact(row) : null;
  }

  private connection(scope: TransactionScope): DatabaseConnection {
    const binding = this.transactions.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    return this.database.resolve(scope, binding);
  }
}
