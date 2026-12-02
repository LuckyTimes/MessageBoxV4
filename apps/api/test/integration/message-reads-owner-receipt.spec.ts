import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { fixture, seed, message, session, count } from '../fixtures/message-reads-sql.js';

it('uses receipts for the exact session and owner only', async () => {
  const value = await seed();
  const active = await session(value);
  const id = await message(value, { session: active });
  await fixture.database.admin.query(
    'INSERT INTO messaging.message_reads(id,tenant_id,session_id,reader_id,message_id) VALUES($1,$2,$3,$4,$5)',
    [randomUUID(), value.tenantId, active, value.targetId, id],
  );
  expect(await count(value)).toBe(1);
  await fixture.database.admin.query(
    'INSERT INTO messaging.message_reads(id,tenant_id,session_id,reader_id,message_id) VALUES($1,$2,$3,$4,$5)',
    [randomUUID(), value.tenantId, active, value.actorId, id],
  );
  expect(await count(value)).toBe(0);
});
