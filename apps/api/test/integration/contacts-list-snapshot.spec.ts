import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { AppConfig } from '#platform/config/app-config';
import { openAccessFixture, type AccessFixture, type AccessScenario } from '../fixtures/access.js';
import { PostgresContactListRepository } from '../../src/modules/messaging/infrastructure/persistence/contact-list.query.js';
import { ListContactsUseCase } from '../../src/modules/messaging/application/list-contacts.use-case.js';
import { ListContactsOperation } from '../../src/modules/messaging/application/list-contacts.operation.js';
import { EncryptedListCursor } from '../../src/modules/messaging/infrastructure/list-cursor.adapter.js';

let fixture: AccessFixture;
let listing: ListContactsUseCase;
const tenants: string[] = [];
beforeAll(async () => {
  fixture = await openAccessFixture();
  const { runner, database, read, facade, authentication } = fixture.services;
  const contacts = new PostgresContactListRepository(runner, database, read);
  const config = new AppConfig({
    DATABASE_URL: fixture.database.runtimeUrl,
    LIST_CURSOR_KEY: randomBytes(32).toString('base64url'),
  });
  listing = new ListContactsUseCase(
    authentication,
    runner,
    new ListContactsOperation(facade, read, contacts, new EncryptedListCursor(config)),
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
async function seed() {
  const s = await fixture.seed({ role: 'tenant_admin', actorOwner: false });
  tenants.push(s.tenantId);
  return s;
}
async function contact(s: AccessScenario, name: string) {
  const id = randomUUID();
  await fixture.database.admin.query(
    "WITH inserted AS (INSERT INTO messaging.subjects(id,tenant_id,kind,display_name) VALUES($1,$2,'contact',$3) RETURNING id,tenant_id) INSERT INTO messaging.contacts(id,tenant_id,phones) SELECT id,tenant_id,'[\"same-phone\"]'::jsonb FROM inserted",
    [id, s.tenantId, name],
  );
  return id;
}
async function conversation(
  s: AccessScenario,
  subject: string,
  messenger: string,
  account = randomUUID(),
) {
  await fixture.database.admin.query(
    "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,'same-peer',$5::jsonb,'direct')",
    [
      randomUUID(),
      s.tenantId,
      subject,
      account,
      JSON.stringify({
        messenger,
        external_peer_id: 'same-peer',
        username: 'same-user',
        phone: 'same-phone',
        providerSecret: 'PRIVATE_PROVIDER_FIELD',
      }),
    ],
  );
  return account;
}
async function page(s: AccessScenario, cursor?: string) {
  const proof = await fixture.services.authentication.verifyCookie(s.cookie);
  return listing.execute(proof, { q: '', queue: '', groupIds: '', ...(cursor ? { cursor } : {}) });
}
function token(value: string | null) {
  if (!value) throw new Error('Expected continuation cursor');
  return value;
}
it('projects all three provider namespaces for one contact and strips private identity fields', async () => {
  const s = await seed();
  const id = await contact(s, 'Three providers');
  await conversation(s, id, 'telegram');
  await conversation(s, id, 'whatsapp');
  await conversation(s, id, 'max');
  const result = await page(s);
  expect(result.items).toHaveLength(1);
  const item = result.items[0];
  expect(item?.id).toBe(id);
  expect(item?.identities.map((v) => v.messenger).sort()).toEqual(['max', 'telegram', 'whatsapp']);
  expect(item?.identities).toEqual(
    expect.arrayContaining([
      {
        messenger: 'telegram',
        external_peer_id: 'same-peer',
        username: 'same-user',
        phone: 'same-phone',
      },
      {
        messenger: 'whatsapp',
        external_peer_id: 'same-peer',
        username: 'same-user',
        phone: 'same-phone',
      },
      {
        messenger: 'max',
        external_peer_id: 'same-peer',
        username: 'same-user',
        phone: 'same-phone',
      },
    ]),
  );
  expect(JSON.stringify(result)).not.toContain('PRIVATE_PROVIDER_FIELD');
});
it('keeps equal peers scoped to accounts and never merges equal phone or username contacts', async () => {
  const s = await seed(),
    foreign = await seed();
  const first = await contact(s, 'Same contact data');
  const second = await contact(s, 'Same contact data');
  const account = await conversation(s, first, 'telegram');
  await conversation(s, first, 'telegram');
  await conversation(s, second, 'telegram');
  await expect(conversation(s, second, 'telegram', account)).rejects.toMatchObject({
    code: '23505',
  });
  const hidden = await contact(foreign, 'FOREIGN');
  await conversation(foreign, hidden, 'telegram', account);
  const result = await page(s);
  expect(result.items.map((v) => v.id).sort()).toEqual([first, second].sort());
  expect(result.items.find((v) => v.id === first)?.identities).toHaveLength(2);
  expect(result.items.find((v) => v.id === second)?.identities).toHaveLength(1);
  expect(JSON.stringify(result)).not.toContain('FOREIGN');
  const rows = await fixture.database.admin.query<{ count: number }>(
    'SELECT count(*)::int FROM messaging.conversations WHERE tenant_id=$1 AND account_id=$2',
    [s.tenantId, account],
  );
  expect(rows.rows[0]?.count).toBe(1);
});
it('returns old or committed whole contact and identity tuples around an atomic writer transaction', async () => {
  const s = await seed();
  const id = await contact(s, 'Before');
  await conversation(s, id, 'telegram');
  await conversation(s, id, 'whatsapp');
  await conversation(s, id, 'max');
  const admin = fixture.database.admin;
  await admin.query('BEGIN');
  try {
    await admin.query(
      'UPDATE messaging.subjects SET display_name=$1 WHERE tenant_id=$2 AND id=$3',
      ['After', s.tenantId, id],
    );
    await admin.query(
      "UPDATE messaging.conversations SET identity=jsonb_set(identity,'{username}','\"after-user\"'::jsonb) WHERE tenant_id=$1 AND subject_id=$2",
      [s.tenantId, id],
    );
    const during = await page(s);
    expect(during.items[0]?.display_name).toBe('Before');
    expect(during.items[0]?.identities).toHaveLength(3);
    expect(during.items[0]?.identities.map((v) => v.username)).toEqual([
      'same-user',
      'same-user',
      'same-user',
    ]);
    await admin.query('COMMIT');
  } finally {
    await admin.query('ROLLBACK');
  }
  const after = await page(s);
  expect(after.items[0]?.display_name).toBe('After');
  expect(after.items[0]?.identities).toHaveLength(3);
  expect(after.items[0]?.identities.map((v) => v.username)).toEqual([
    'after-user',
    'after-user',
    'after-user',
  ]);
});
it('invalidates actual use case cursors after visible names and identity fields change', async () => {
  const s = await seed();
  await fixture.database.admin.query(
    "WITH inserted AS (INSERT INTO messaging.subjects(id,tenant_id,kind,display_name) SELECT gen_random_uuid(),$1,'contact','Contact '||lpad(n::text,3,'0') FROM generate_series(1,51)n RETURNING id,tenant_id) INSERT INTO messaging.contacts(id,tenant_id,phones) SELECT id,tenant_id,'[]'::jsonb FROM inserted",
    [s.tenantId],
  );
  const first = await page(s);
  const cursor = token(first.next_cursor);
  expect(first.items).toHaveLength(50);
  expect((await page(s, cursor)).items).toHaveLength(1);
  const selected = first.items[0];
  if (!selected) throw new Error('No first contact');
  await fixture.database.admin.query(
    'UPDATE messaging.subjects SET display_name=$1 WHERE tenant_id=$2 AND id=$3',
    ['Changed', s.tenantId, selected.id],
  );
  await expect(page(s, cursor)).rejects.toMatchObject({ code: 'CURSOR_EXPIRED' });
  await conversation(s, selected.id, 'max');
  const refreshed = token((await page(s)).next_cursor);
  expect((await page(s, refreshed)).items).toHaveLength(1);
  await fixture.database.admin.query(
    "UPDATE messaging.conversations SET identity=jsonb_set(identity,'{username}','\"changed-user\"'::jsonb) WHERE tenant_id=$1 AND subject_id=$2",
    [s.tenantId, selected.id],
  );
  await expect(page(s, refreshed)).rejects.toMatchObject({ code: 'CURSOR_EXPIRED' });
  expect((await page(s)).items.find((v) => v.id === selected.id)?.identities[0]?.username).toBe(
    'changed-user',
  );
});
