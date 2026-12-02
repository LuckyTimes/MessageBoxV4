import { contactGroupGrants } from '../fixtures/contact-group-grants.js';
import {
  createContactMutation,
  contactMutationHeaders,
  seedContactCsrf,
} from '../fixtures/contact-mutation.js';
import { RecordEventUseCase } from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openAccessFixture, type AccessFixture, type AccessScenario } from '../fixtures/access.js';
import { DrizzleContactRepository } from '../../src/modules/messaging/infrastructure/persistence/drizzle-contact.repository.js';
import { CreateContactOperation } from '../../src/modules/messaging/application/create-contact.operation.js';
import { CreateContactUseCase } from '../../src/modules/messaging/application/create-contact.use-case.js';
import { ContactRepository } from '../../src/modules/messaging/application/contact.repository.js';
import { Contact } from '../../src/modules/messaging/domain/contact.entity.js';
import type { TransactionScope } from '#platform/database/transaction-scope';

let fixture: AccessFixture;
let creation: CreateContactUseCase;
let repository: DrizzleContactRepository;
const tenants: string[] = [];
beforeAll(async () => {
  fixture = await openAccessFixture();
  repository = new DrizzleContactRepository(fixture.services.runner, fixture.services.database);
  creation = createUseCase(repository);
});
afterAll(async () => {
  await fixture.database.admin.query(
    'DELETE FROM messaging.contacts WHERE tenant_id=ANY($1::uuid[])',
    [tenants],
  );
  await fixture.database.admin.query(
    'DELETE FROM messaging.subjects WHERE tenant_id=ANY($1::uuid[])',
    [tenants],
  );
  await fixture.close();
});
function createUseCase(contacts: ContactRepository) {
  const services = fixture.services;
  const groups = contactGroupGrants(services);
  return new CreateContactUseCase(
    createContactMutation(fixture),
    services.runner,
    new CreateContactOperation(
      services.facade,
      groups,
      contacts,
      new RecordEventUseCase(services.runner, new DrizzleAuditRepository(services.database)),
    ),
  );
}
async function create(cookie: string, command: Parameters<CreateContactUseCase['execute']>[1]) {
  return creation.execute(contactMutationHeaders(cookie), command, randomUUID());
}
async function seed(role: 'tenant_admin' | 'manager' = 'tenant_admin') {
  const scenario = await fixture.seed({ role, actorOwner: false });
  tenants.push(scenario.tenantId);
  await seedContactCsrf(fixture, scenario);
  return scenario;
}
async function group(scenario: AccessScenario, name: string, eligible = false) {
  const id = randomUUID();
  await fixture.database.admin.query(
    'INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,$3)',
    [id, scenario.tenantId, name],
  );
  if (eligible)
    await fixture.database.admin.query(
      'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
      [randomUUID(), scenario.tenantId, scenario.actorId, id],
    );
  return id;
}
async function counts(scenario: AccessScenario) {
  const result = await fixture.database.admin.query<{ subjects: number; contacts: number }>(
    'SELECT (SELECT count(*)::int FROM messaging.subjects WHERE tenant_id=$1) AS subjects, (SELECT count(*)::int FROM messaging.contacts WHERE tenant_id=$1) AS contacts',
    [scenario.tenantId],
  );
  return result.rows[0];
}
const input = {
  displayName: '  Synthetic contact  ',
  phones: ['+123', { other: [null, true, 7] }],
};

it('commits one contact and subject without conversations and preserves recursive phone values', async () => {
  const scenario = await seed();
  const result = await create(scenario.cookie, input);
  expect(result).toMatchObject({
    tenantId: scenario.tenantId,
    displayName: 'Synthetic contact',
    groupId: null,
    phones: input.phones,
  });
  expect(await counts(scenario)).toEqual({ subjects: 1, contacts: 1 });
  const restored = await fixture.run(scenario, 'shared', (scope) =>
    repository.find(scope, result.id),
  );
  expect(restored?.snapshot()).toEqual(result);
});
it('selects the first eligible name ordered group for a manager', async () => {
  const scenario = await seed('manager');
  await group(scenario, 'A inaccessible');
  await group(scenario, 'C eligible', true);
  const first = await group(scenario, 'B eligible', true);
  expect((await create(scenario.cookie, input)).groupId).toBe(first);
});
it('preserves an administrator explicit null instead of choosing the default group', async () => {
  const scenario = await seed();
  const defaultGroup = await group(scenario, 'Default');
  expect((await create(scenario.cookie, input)).groupId).toBe(defaultGroup);
  expect((await create(scenario.cookie, { ...input, groupId: null })).groupId).toBeNull();
});
it('denies foreign explicit groups before any rows are committed', async () => {
  const scenario = await seed();
  const foreign = await seed();
  const foreignGroup = await group(foreign, 'Foreign');
  await expect(create(scenario.cookie, { ...input, groupId: foreignGroup })).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
  expect(await counts(scenario)).toEqual({ subjects: 0, contacts: 0 });
  expect(await counts(foreign)).toEqual({ subjects: 0, contacts: 0 });
});
it('denies a manager without eligible groups and explicit null', async () => {
  const scenario = await seed('manager');
  await expect(create(scenario.cookie, input)).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
  await expect(create(scenario.cookie, { ...input, groupId: null })).rejects.toMatchObject({
    code: 'ACCESS_DENIED',
  });
  expect(await counts(scenario)).toEqual({ subjects: 0, contacts: 0 });
});
it('does not merge concurrent identical name and phone submissions', async () => {
  const scenario = await seed();
  const [first, second] = await Promise.all([
    create(scenario.cookie, input),
    create(scenario.cookie, input),
  ]);
  expect(first.id).not.toBe(second.id);
  expect(await counts(scenario)).toEqual({ subjects: 2, contacts: 2 });
});
it('does not read a foreign contact through a genuine other-tenant scope', async () => {
  const scenario = await seed();
  const foreign = await seed();
  const created = await create(foreign.cookie, input);
  expect(
    await fixture.run(scenario, 'shared', (scope) => repository.find(scope, created.id)),
  ).toBeNull();
});
it('copies nested inputs before transaction awaits', async () => {
  const scenario = await seed();
  const command = { displayName: 'Original', phones: ['Original'] };
  const pending = creation.execute(contactMutationHeaders(scenario.cookie), command, randomUUID());
  command.displayName = 'Changed';
  command.phones[0] = 'Changed';
  expect(await pending).toMatchObject({ displayName: 'Original', phones: ['Original'] });
});
class FailingContactRepository extends ContactRepository {
  constructor(private readonly actual: ContactRepository) {
    super();
  }
  async create(scope: TransactionScope, contact: Contact): Promise<Contact> {
    await this.actual.create(scope, contact);
    throw new Error('Synthetic staged-write fault');
  }
  find(scope: TransactionScope, id: string): Promise<Contact | null> {
    return this.actual.find(scope, id);
  }
}
it('rolls back both rows after a staged owning write fails', async () => {
  const scenario = await seed();
  const failing = createUseCase(new FailingContactRepository(repository));
  await expect(
    failing.execute(contactMutationHeaders(scenario.cookie), input, randomUUID()),
  ).rejects.toThrow();
  expect(await counts(scenario)).toEqual({ subjects: 0, contacts: 0 });
});
it('rejects a revoked local session before creating a contact', async () => {
  const scenario = await seed();
  await fixture.database.admin.query(
    'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1',
    [scenario.tenantId],
  );
  await expect(create(scenario.cookie, input)).rejects.toMatchObject({
    code: 'SESSION_UNAVAILABLE',
  });
  expect(await counts(scenario)).toEqual({ subjects: 0, contacts: 0 });
});
