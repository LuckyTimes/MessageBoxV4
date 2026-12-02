import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openAccessFixture, type AccessFixture, type AccessScenario } from '../fixtures/access.js';
import { PostgresContactListRepository } from '../../src/modules/messaging/infrastructure/persistence/contact-list.query.js';

let fixture: AccessFixture;
let contacts: PostgresContactListRepository;
const tenants: string[] = [];
beforeAll(async () => {
  fixture = await openAccessFixture();
  contacts = new PostgresContactListRepository(
    fixture.services.runner,
    fixture.services.database,
    fixture.services.read,
  );
});
afterAll(async () => {
  await fixture.database.admin.query(
    'DELETE FROM messaging.conversations WHERE tenant_id=ANY($1::uuid[])',
    [tenants],
  );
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
async function seed(role: 'tenant_admin' | 'manager' = 'tenant_admin') {
  const scenario = await fixture.seed({ role, actorOwner: false });
  tenants.push(scenario.tenantId);
  return scenario;
}
async function contact(scenario: AccessScenario, name: string, groupId: string | null = null) {
  const id = randomUUID();
  await fixture.database.admin.query(
    "WITH subject AS (INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id) VALUES($1,$2,'contact',$3,$4) RETURNING id,tenant_id) INSERT INTO messaging.contacts(id,tenant_id,phones) SELECT id,tenant_id,'[]'::jsonb FROM subject",
    [id, scenario.tenantId, name, groupId],
  );
  return id;
}
async function group(scenario: AccessScenario) {
  const id = randomUUID();
  await fixture.database.admin.query(
    "INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,'Visible')",
    [id, scenario.tenantId],
  );
  await fixture.database.admin.query(
    'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), scenario.tenantId, scenario.actorId, id],
  );
  return id;
}
async function conversation(
  scenario: AccessScenario,
  subjectId: string,
  identity: unknown,
  accountId = randomUUID(),
) {
  await fixture.database.admin.query(
    "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,'same-external',$5::jsonb,'direct')",
    [randomUUID(), scenario.tenantId, subjectId, accountId, JSON.stringify(identity)],
  );
  return accountId;
}
async function snapshot(scenario: AccessScenario, query = '') {
  return fixture.run(scenario, 'shared', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const plan = await fixture.services.read.create(scope, context);
    return contacts.snapshot(scope, plan, query);
  });
}
const identity = {
  messenger: 'telegram',
  external_peer_id: 'same-external',
  username: null,
  phone: null,
};

it('returns the entire ordered visible snapshot before pagination without a fifty row cap', async () => {
  const scenario = await seed();
  await fixture.database.admin.query(
    "WITH inserted AS (INSERT INTO messaging.subjects(id,tenant_id,kind,display_name) SELECT gen_random_uuid(),$1,'contact','Contact ' || lpad(n::text,3,'0') FROM generate_series(1,57) n RETURNING id,tenant_id) INSERT INTO messaging.contacts(id,tenant_id,phones) SELECT id,tenant_id,'[]'::jsonb FROM inserted",
    [scenario.tenantId],
  );
  const result = await snapshot(scenario);
  expect(result.items).toHaveLength(57);
  expect(result.items[0]?.display_name).toBe('Contact 001');
  expect(result.items[56]?.display_name).toBe('Contact 057');
});
it('uses name search including source percent and underscore wildcards and a stable ID tie break', async () => {
  const scenario = await seed();
  const second = await contact(scenario, 'Alpha');
  const first = await contact(scenario, 'Alpha');
  await contact(scenario, 'Beta');
  expect((await snapshot(scenario, 'A_ph%')).items.map((item) => item.id)).toEqual(
    [first, second].sort(),
  );
  expect((await snapshot(scenario, ' Alpha ')).items).toEqual([]);
});
it('keeps all same-subject identities after group access without adding an account group read gate', async () => {
  const scenario = await seed('manager');
  const groupId = await group(scenario);
  const id = await contact(scenario, 'Visible', groupId);
  await conversation(scenario, id, { ...identity, providerToken: 'SECRET' });
  await conversation(scenario, id, { ...identity, messenger: 'max', privateConfig: 'SECRET' });
  const result = await snapshot(scenario);
  expect(result.items).toHaveLength(1);
  expect(result.items[0]?.identities).toHaveLength(2);
  expect(result.items[0]?.identities.map((item) => item.messenger).sort()).toEqual([
    'max',
    'telegram',
  ]);
  expect(JSON.stringify(result)).not.toContain('SECRET');
});
it('hides foreign and inaccessible subjects before constructing identity projections', async () => {
  const scenario = await seed('manager');
  const foreign = await seed();
  const hidden = await contact(scenario, 'Hidden');
  const foreignId = await contact(foreign, 'Foreign');
  await conversation(scenario, hidden, { ...identity, username: 'HIDDEN' });
  await conversation(foreign, foreignId, { ...identity, username: 'FOREIGN' });
  expect((await snapshot(scenario)).items).toEqual([]);
});
it('uses an actual conversation account intersection for null-group contact access', async () => {
  const scenario = await seed('manager');
  const groupId = await group(scenario);
  const id = await contact(scenario, 'Fallback');
  const accountId = await conversation(scenario, id, identity);
  await fixture.database.admin.query(
    'INSERT INTO access.account_assignment_states(id,tenant_id,account_id) VALUES($1,$2,$3)',
    [randomUUID(), scenario.tenantId, accountId],
  );
  await fixture.database.admin.query(
    'INSERT INTO access.account_groups(id,tenant_id,account_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), scenario.tenantId, accountId, groupId],
  );
  expect((await snapshot(scenario)).items.map((item) => item.id)).toEqual([id]);
});
it('returns a trusted database clock even for an empty result', async () => {
  const scenario = await seed();
  const before = await fixture.database.admin.query<{ epoch: string }>(
    'SELECT floor(extract(epoch from statement_timestamp()))::bigint::text AS epoch',
  );
  const result = await snapshot(scenario);
  const after = await fixture.database.admin.query<{ epoch: string }>(
    'SELECT ceil(extract(epoch from statement_timestamp()))::bigint::text AS epoch',
  );
  expect(result.items).toEqual([]);
  expect(result.nowEpochSeconds).toBeGreaterThanOrEqual(Number(before.rows[0]?.epoch));
  expect(result.nowEpochSeconds).toBeLessThanOrEqual(Number(after.rows[0]?.epoch));
});
it('fails safely for malformed persisted identity instead of silently dropping a channel', async () => {
  const scenario = await seed();
  const id = await contact(scenario, 'Malformed');
  await conversation(scenario, id, { messenger: 'invented', external_peer_id: 'peer' });
  await expect(snapshot(scenario)).rejects.toMatchObject({ code: 'DEPENDENCY_UNAVAILABLE' });
});
it('rejects copied parameters and closed-scope plans at the repository boundary', async () => {
  const scenario = await seed();
  const captured = await fixture.run(scenario, 'shared', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const plan = await fixture.services.read.create(scope, context);
    const parameters = await fixture.services.read.revalidate(scope, plan);
    await expect(contacts.snapshot(scope, parameters, '')).rejects.toMatchObject({
      code: 'ACCESS_DENIED',
    });
    return { scope, plan };
  });
  await expect(contacts.snapshot(captured.scope, captured.plan, '')).rejects.toThrow();
});
