import { contactGroupGrants } from './contact-group-grants.js';
import {
  createContactMutation,
  contactMutationHeaders,
  seedContactCsrf,
} from './contact-mutation.js';
import { randomBytes, randomUUID } from 'node:crypto';
import { AppConfig } from '#platform/config/app-config';
import { AuditFacade } from '#modules/audit';
import type { ContactRepository } from '../../src/modules/messaging/application/contact.repository.js';
import type { ContactSnapshot } from '../../src/modules/messaging/domain/contact.entity.js';
import { RecordEventUseCase } from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';
import { CreateContactOperation } from '../../src/modules/messaging/application/create-contact.operation.js';
import { CreateContactUseCase } from '../../src/modules/messaging/application/create-contact.use-case.js';
import {
  ListContactsOperation,
  type ContactListResult,
} from '../../src/modules/messaging/application/list-contacts.operation.js';
import { ListContactsUseCase } from '../../src/modules/messaging/application/list-contacts.use-case.js';
import { DrizzleContactRepository } from '../../src/modules/messaging/infrastructure/persistence/drizzle-contact.repository.js';
import { PostgresContactListRepository } from '../../src/modules/messaging/infrastructure/persistence/contact-list.query.js';
import { EncryptedListCursor } from '../../src/modules/messaging/infrastructure/list-cursor.adapter.js';
import {
  openContactFacadeFixture,
  type CardScenario,
  type ContactFacadeFixture,
} from './contact-facade.js';

interface StoredPhones {
  readonly canonical: string;
  readonly shape: 'array' | 'object';
}
interface Counts {
  readonly subjects: number;
  readonly contacts: number;
  readonly audit: number;
}
export class PhonePersistenceFixture {
  readonly repository: DrizzleContactRepository;
  readonly audit: RecordEventUseCase;
  private readonly creation: CreateContactUseCase;
  private readonly listing: ListContactsUseCase;
  private readonly csrfSeeds = new Map<string, Promise<void>>();

  constructor(readonly cards: ContactFacadeFixture) {
    const services = cards.access.services;
    this.repository = new DrizzleContactRepository(services.runner, services.database);
    this.audit = new RecordEventUseCase(
      services.runner,
      new DrizzleAuditRepository(services.database),
    );
    this.creation = this.owner(this.repository, this.audit);
    const config = new AppConfig({
      DATABASE_URL: cards.access.database.runtimeUrl,
      LIST_CURSOR_KEY: randomBytes(32).toString('base64url'),
    });
    this.listing = new ListContactsUseCase(
      services.authentication,
      services.runner,
      new ListContactsOperation(
        services.facade,
        services.read,
        new PostgresContactListRepository(services.runner, services.database, services.read),
        new EncryptedListCursor(config),
      ),
    );
  }

  owner(contacts: ContactRepository, audit: AuditFacade): CreateContactUseCase {
    const services = this.cards.access.services;
    return new CreateContactUseCase(
      createContactMutation(this.cards.access),
      services.runner,
      new CreateContactOperation(services.facade, contactGroupGrants(services), contacts, audit),
    );
  }

  async create(
    scenario: CardScenario,
    phones: unknown,
    owner: CreateContactUseCase = this.creation,
  ): Promise<ContactSnapshot> {
    let seeded = this.csrfSeeds.get(scenario.sessionId);
    if (!seeded) {
      seeded = seedContactCsrf(this.cards.access, scenario);
      this.csrfSeeds.set(scenario.sessionId, seeded);
    }
    await seeded;
    return owner.execute(
      contactMutationHeaders(scenario.cookie),
      { displayName: 'Synthetic phones', phones, groupId: scenario.groupId },
      randomUUID(),
    );
  }

  async read(scenario: CardScenario, id: string): Promise<ContactSnapshot | null> {
    return this.cards.run(scenario, id, async (scope) => {
      const contact = await this.repository.find(scope, id);
      return contact?.snapshot() ?? null;
    });
  }

  async page(scenario: CardScenario, cursor?: string): Promise<ContactListResult> {
    const proof = await this.cards.access.services.authentication.verifyCookie(scenario.cookie);
    return this.listing.execute(proof, {
      q: '',
      queue: '',
      groupIds: '',
      ...(cursor === undefined ? {} : { cursor }),
    });
  }

  async raw(scenario: CardScenario, id: string): Promise<StoredPhones> {
    const result = await this.cards.access.database.admin.query<StoredPhones>(
      'SELECT phones::text AS canonical,jsonb_typeof(phones) AS shape FROM messaging.contacts WHERE tenant_id=$1 AND id=$2',
      [scenario.tenantId, id],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Missing scoped stored phones');
    return row;
  }

  async setPhones(scenario: CardScenario, id: string, raw: string): Promise<void> {
    await this.cards.access.database.admin.query(
      'UPDATE messaging.contacts SET phones=$1::jsonb WHERE tenant_id=$2 AND id=$3',
      [raw, scenario.tenantId, id],
    );
  }

  async batch51(scenario: CardScenario): Promise<string> {
    const result = await this.cards.access.database.admin.query<{ id: string }>(
      `WITH inserted AS (
        INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id)
        SELECT gen_random_uuid(),$1,'contact','Phone ' || lpad(n::text,3,'0'),$2
        FROM generate_series(1,51) n RETURNING id,tenant_id,display_name
      ), phones AS (
        INSERT INTO messaging.contacts(id,tenant_id,phones)
        SELECT id,tenant_id,CASE WHEN display_name='Phone 001'
          THEN '[9007199254740992]'::jsonb ELSE '[]'::jsonb END
        FROM inserted RETURNING id
      )
      SELECT inserted.id FROM inserted JOIN phones USING(id)
      WHERE inserted.display_name='Phone 001'`,
      [scenario.tenantId, scenario.groupId],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Missing finite batch anchor');
    return row.id;
  }

  async counts(scenario: CardScenario): Promise<Counts> {
    const result = await this.cards.access.database.admin.query<Counts>(
      `SELECT
        (SELECT count(*)::int FROM messaging.subjects WHERE tenant_id=$1) AS subjects,
        (SELECT count(*)::int FROM messaging.contacts WHERE tenant_id=$1) AS contacts,
        (SELECT count(*)::int FROM audit.events WHERE tenant_id=$1) AS audit`,
      [scenario.tenantId],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Missing scoped counts');
    return row;
  }

  close(): Promise<void> {
    return this.cards.close();
  }
}
export async function openPhonePersistenceFixture(): Promise<PhonePersistenceFixture> {
  return new PhonePersistenceFixture(await openContactFacadeFixture());
}
