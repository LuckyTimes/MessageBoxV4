import { randomUUID } from 'node:crypto';
import { Client } from 'pg';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { openDatabaseFixture, type DatabaseFixture } from '../fixtures/database.js';

let fixture: DatabaseFixture;
const tenantIds: string[] = [];
beforeAll(async () => {
  fixture = await openDatabaseFixture('generated');
});
afterAll(async () => {
  await fixture.admin.query('DELETE FROM messaging.conversations WHERE tenant_id=ANY($1::uuid[])', [
    tenantIds,
  ]);
  await fixture.admin.query('DELETE FROM messaging.subjects WHERE tenant_id=ANY($1::uuid[])', [
    tenantIds,
  ]);
  await fixture.close();
});

async function subject(tenantId = randomUUID()) {
  tenantIds.push(tenantId);
  const id = randomUUID();
  await fixture.admin.query(
    "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name) VALUES($1,$2,'conversation','Synthetic conversation')",
    [id, tenantId],
  );
  return { tenantId, subjectId: id };
}
async function runtime<T>(tenantId: string, work: (client: Client) => Promise<T>): Promise<T> {
  const client = new Client({ connectionString: fixture.runtimeUrl });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query("SELECT set_config('messagebox.tenant_id',$1,true)", [tenantId]);
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    await client.end();
  }
}
function insert(
  client: Client,
  input: Readonly<{ tenantId: string; subjectId: string; accountId: string; externalId: string }>,
) {
  return client.query<{ id: string; identity: unknown; kind: string }>(
    'INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity) VALUES($1,$2,$3,$4,$5,$6::jsonb) RETURNING id,identity,kind',
    [
      randomUUID(),
      input.tenantId,
      input.subjectId,
      input.accountId,
      input.externalId,
      JSON.stringify({ external_peer_id: 'synthetic-peer', nested: { retained: true } }),
    ],
  );
}
async function seedConversation() {
  const owner = await subject();
  const input = { ...owner, accountId: randomUUID(), externalId: 'synthetic-external' };
  const result = await runtime(owner.tenantId, (client) => insert(client, input));
  const row = result.rows[0];
  if (!row) throw new Error('Synthetic conversation missing');
  return { ...input, id: row.id };
}

it('persists provider identity without an empty default and keeps unknown kind explicit', async () => {
  const owner = await subject();
  const result = await runtime(owner.tenantId, (client) =>
    insert(client, { ...owner, accountId: randomUUID(), externalId: 'synthetic-external' }),
  );
  expect(result.rows[0]).toMatchObject({
    identity: { external_peer_id: 'synthetic-peer', nested: { retained: true } },
    kind: 'unknown',
  });
});
it('denies duplicate external identity within an account but allows a different account', async () => {
  const first = await seedConversation();
  await expect(runtime(first.tenantId, (client) => insert(client, first))).rejects.toMatchObject({
    code: '23505',
  });
  const other = await runtime(first.tenantId, (client) =>
    insert(client, { ...first, accountId: randomUUID() }),
  );
  expect(other.rowCount).toBe(1);
});
it('hides another tenant rows and allows its independent account external namespace', async () => {
  const first = await seedConversation();
  const second = await subject();
  const result = await runtime(second.tenantId, async (client) => {
    const hidden = await client.query('SELECT id FROM messaging.conversations WHERE id=$1', [
      first.id,
    ]);
    await insert(client, { ...first, ...second });
    return hidden.rowCount;
  });
  expect(result).toBe(0);
});
it('rejects a subject belonging to another tenant through the composite foreign key', async () => {
  const foreign = await subject();
  const local = await subject();
  await expect(
    runtime(local.tenantId, (client) =>
      insert(client, {
        tenantId: local.tenantId,
        subjectId: foreign.subjectId,
        accountId: randomUUID(),
        externalId: 'synthetic-external',
      }),
    ),
  ).rejects.toMatchObject({ code: '23503' });
});
it('rejects inserting another tenant row through runtime RLS', async () => {
  const foreign = await subject();
  const local = await subject();
  await expect(
    runtime(local.tenantId, (client) =>
      insert(client, { ...foreign, accountId: randomUUID(), externalId: 'synthetic-external' }),
    ),
  ).rejects.toMatchObject({ code: '42501' });
});
it('requires identity instead of silently storing fabricated empty JSON', async () => {
  const owner = await subject();
  await expect(
    runtime(owner.tenantId, (client) =>
      client.query(
        'INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id) VALUES($1,$2,$3,$4,$5)',
        [randomUUID(), owner.tenantId, owner.subjectId, randomUUID(), 'synthetic-external'],
      ),
    ),
  ).rejects.toMatchObject({ code: '23502' });
});
it('rejects an unsupported kind and permits only the approved mutable columns', async () => {
  const row = await seedConversation();
  await expect(
    runtime(row.tenantId, (client) =>
      client.query("UPDATE messaging.conversations SET kind='invented' WHERE id=$1", [row.id]),
    ),
  ).rejects.toMatchObject({ code: '23514' });
  const target = await subject(row.tenantId);
  const result = await runtime(row.tenantId, (client) =>
    client.query<{ subject_id: string; kind: string; identity: unknown }>(
      "UPDATE messaging.conversations SET subject_id=$1,kind='group',identity=$2::jsonb,updated_at=now() WHERE id=$3 RETURNING subject_id,kind,identity",
      [target.subjectId, JSON.stringify({ external_peer_id: 'retained-peer' }), row.id],
    ),
  );
  expect(result.rows[0]).toEqual({
    subject_id: target.subjectId,
    kind: 'group',
    identity: { external_peer_id: 'retained-peer' },
  });
});
it.each([
  'UPDATE messaging.conversations SET id=id WHERE id=$1',
  'UPDATE messaging.conversations SET tenant_id=tenant_id WHERE id=$1',
  'UPDATE messaging.conversations SET account_id=account_id WHERE id=$1',
  'UPDATE messaging.conversations SET external_id=external_id WHERE id=$1',
  'UPDATE messaging.conversations SET created_at=created_at WHERE id=$1',
  'DELETE FROM messaging.conversations WHERE id=$1',
])('denies runtime immutable identity or deletion: %s', async (statement) => {
  const row = await seedConversation();
  await expect(
    runtime(row.tenantId, (client) => client.query(statement, [row.id])),
  ).rejects.toMatchObject({ code: '42501' });
});
