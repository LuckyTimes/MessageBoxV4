import { randomUUID } from 'node:crypto';
import { expect, it } from 'vitest';
import { fixture, seed, message, session, count } from '../fixtures/message-reads-sql.js';

it('counts only H-visible inbound facts when there has never been a session', async () => {
  const value = await seed();
  await message(value);
  await message(value, { direction: 'outbound' });
  await message(value, { group: value.hiddenGroup });
  expect(await count(value)).toBe(1);
});
it('keeps late old timestamp exact-session messages unread and applies microsecond history eligibility', async () => {
  const value = await seed();
  const active = await session(value);
  await message(value, { session: active, at: '2025-01-01T00:00:00Z' });
  await message(value, { source: 'history', at: '2026-01-01T00:00:00.500000Z' });
  await message(value, { source: 'history', at: '2026-01-01T00:00:00.499999Z' });
  await message(value);
  expect(await count(value)).toBe(2);
});
it('does not replace a hidden active session with never-session fallback', async () => {
  const value = await seed();
  const active = await session(value, value.hiddenGroup);
  await message(value, { session: active, group: value.hiddenGroup });
  await message(value, { source: 'history' });
  expect(await count(value)).toBe(0);
  await fixture.database.admin.query(
    "UPDATE identity.memberships SET role='tenant_admin' WHERE id=$1",
    [value.membershipId],
  );
  expect(await count(value)).toBe(1);
});
it('keeps the actual hidden previous cutoff and strict microsecond boundary', async () => {
  const value = await seed();
  await session(value, value.hiddenGroup, '2026-01-01T00:00:05.123456Z');
  await message(value, { at: '2026-01-01T00:00:05.123455Z' });
  await message(value, { at: '2026-01-01T00:00:05.123456Z' });
  await message(value, { at: '2026-01-01T00:00:05.123457Z' });
  expect(await count(value)).toBe(1);
});
it('does not expose another tenant subject count even with its UUID', async () => {
  const own = await seed();
  const other = await seed();
  await message(other);
  await expect(count(own, other.subject)).rejects.toMatchObject({ code: 'RESOURCE_UNAVAILABLE' });
});
it('hidden message additions do not change counts with unchanged responsibility state', async () => {
  const value = await seed();
  await message(value);
  const before = await count(value);
  await message(value, { group: value.hiddenGroup, at: '2030-01-01T00:00:00Z' });
  expect(await count(value)).toBe(before);
});

it('uses completed responsibilities referenced by messages moved through binding', async () => {
  const value = await seed();
  const previous = await session(value, value.group, '2026-01-01T00:00:20Z');
  const linked = await message(value, { session: previous });
  const target = randomUUID();
  await fixture.database.admin.query(
    "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id) VALUES($1,$2,'contact','Synthetic bind target',$3)",
    [target, value.tenantId, value.group],
  );
  await fixture.database.admin.query('UPDATE messaging.messages SET subject_id=$1 WHERE id=$2', [
    target,
    linked,
  ]);
  await fixture.database.admin.query(
    'UPDATE messaging.conversations SET subject_id=$1 WHERE tenant_id=$2 AND id=$3',
    [target, value.tenantId, value.conversation],
  );
  const before = await message(value, { at: '2026-01-01T00:00:15Z' });
  const after = await message(value, { at: '2026-01-01T00:00:21Z' });
  await fixture.database.admin.query(
    'UPDATE messaging.messages SET subject_id=$1 WHERE id=ANY($2::uuid[])',
    [target, [before, after]],
  );
  expect(await count(value, target)).toBe(1);
});
