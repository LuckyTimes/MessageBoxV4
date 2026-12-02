import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  historyMessages,
  historySubjects,
  messageReadPredicate,
} from '../../src/modules/messaging/infrastructure/history-access-predicate.js';
import { openAccessFixture, type AccessFixture, type AccessScenario } from '../fixtures/access.js';

let fixture: AccessFixture;
const tenants: string[] = [];
beforeAll(async () => {
  fixture = await openAccessFixture();
});
afterAll(async () => {
  for (const table of ['messages', 'responsibilities', 'conversations', 'subjects']) {
    await fixture.database.admin.query(
      'DELETE FROM messaging.' + table + ' WHERE tenant_id=ANY($1::uuid[])',
      [tenants],
    );
  }
  await fixture.close();
});

async function scenario(isAdmin = false) {
  const actor = await fixture.seed({
    role: isAdmin ? 'tenant_admin' : 'manager',
    actorOwner: false,
  });
  tenants.push(actor.tenantId);
  const group = randomUUID();
  const hiddenGroup = randomUUID();
  const account = randomUUID();
  await fixture.database.admin.query(
    'INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$3,$4),($2,$3,$5)',
    [group, hiddenGroup, actor.tenantId, 'Visible', 'Hidden'],
  );
  await fixture.database.admin.query(
    'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), actor.tenantId, actor.actorId, group],
  );
  await fixture.database.admin.query(
    'INSERT INTO access.account_assignment_states(id,tenant_id,account_id) VALUES($1,$2,$3)',
    [randomUUID(), actor.tenantId, account],
  );
  await fixture.database.admin.query(
    'INSERT INTO access.account_groups(id,tenant_id,account_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), actor.tenantId, account, group],
  );
  return { actor, group, hiddenGroup, account };
}
async function subject(actor: AccessScenario, group: string | null, kind = 'conversation') {
  const id = randomUUID();
  await fixture.database.admin.query(
    'INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id) VALUES($1,$2,$3,$4,$5)',
    [id, actor.tenantId, kind, 'Synthetic history subject', group],
  );
  return id;
}
async function conversation(actor: AccessScenario, subjectId: string, account: string) {
  const id = randomUUID();
  await fixture.database.admin.query(
    'INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity) VALUES($1,$2,$3,$4,$5,$6::jsonb)',
    [id, actor.tenantId, subjectId, account, id, JSON.stringify({ external_peer_id: id })],
  );
  return id;
}
async function session(actor: AccessScenario, subjectId: string, group: string) {
  const id = randomUUID();
  await fixture.database.admin.query(
    'INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,group_id) VALUES($1,$2,$3,$4,$5)',
    [id, actor.tenantId, subjectId, actor.actorId, group],
  );
  return id;
}
interface MessageSeed {
  readonly actor: AccessScenario;
  readonly subjectId: string;
  readonly conversationId: string;
  readonly account: string;
  readonly group: string | null;
  readonly sessionId?: string;
}
async function message(input: MessageSeed) {
  const id = randomUUID();
  await fixture.database.admin.query(
    'INSERT INTO messaging.messages(id,tenant_id,subject_id,conversation_id,account_id,session_id,history_group_id,direction,source,author,occurred_at) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11)',
    [
      id,
      input.actor.tenantId,
      input.subjectId,
      input.conversationId,
      input.account,
      input.sessionId ?? null,
      input.group,
      'inbound',
      'history',
      JSON.stringify({ kind: 'peer', user_id: null, display_name: 'Synthetic peer' }),
      '2026-11-09T12:00:00.123456+00:00',
    ],
  );
  return id;
}
async function visible(actor: AccessScenario) {
  return fixture.run(actor, 'shared', async (scope, proof) => {
    const context = await fixture.services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    const opaque = await fixture.services.read.create(scope, context);
    const plan = await fixture.services.read.revalidate(scope, opaque);
    const binding = fixture.services.runner.assertActive(scope, {
      rank: 10,
      namespace: 'tenant-authority',
      tenantId: scope.tenantId,
      resourceId: scope.tenantId,
      mode: 'shared',
    });
    const database = fixture.services.database.resolve(scope, binding);
    const rows = await database
      .select({ id: historyMessages.id })
      .from(historyMessages)
      .innerJoin(historySubjects, eq(historyMessages.subjectId, historySubjects.id))
      .where(messageReadPredicate(plan))
      .orderBy(historyMessages.id);
    await fixture.services.read.revalidate(scope, opaque);
    return rows.map((row) => row.id);
  });
}
async function graph(isAdmin = false, currentNull = false, kind = 'conversation') {
  const seeded = await scenario(isAdmin);
  const subjectId = await subject(seeded.actor, currentNull ? null : seeded.group, kind);
  const conversationId = await conversation(seeded.actor, subjectId, seeded.account);
  return { ...seeded, subjectId, conversationId };
}

it('uses historical session group even when the viewer owns the hidden session', async () => {
  const g = await graph();
  const hiddenSession = await session(g.actor, g.subjectId, g.hiddenGroup);
  await message({ ...g, sessionId: hiddenSession });
  expect(await visible(g.actor)).toEqual([]);
});
it('uses session group rather than a conflicting message history group', async () => {
  const g = await graph();
  const ownSession = await session(g.actor, g.subjectId, g.group);
  const id = await message({ ...g, sessionId: ownSession, group: g.hiddenGroup });
  expect(await visible(g.actor)).toEqual([id]);
});
it('filters sessionless hidden history before returning message identities', async () => {
  const g = await graph();
  const allowed = await message(g);
  await message({ ...g, group: g.hiddenGroup });
  expect(await visible(g.actor)).toEqual([allowed]);
});
it('permits NULL current and history via actual bound contact conversations', async () => {
  const g = await graph(false, true, 'contact');
  const id = await message({ ...g, group: null });
  expect(await visible(g.actor)).toEqual([id]);
});
it('denies NULL history once a current group has been assigned', async () => {
  const g = await graph();
  await message({ ...g, group: null });
  expect(await visible(g.actor)).toEqual([]);
});
it('denies current hidden group even when historical group is visible', async () => {
  const g = await graph();
  await fixture.database.admin.query(
    'UPDATE messaging.subjects SET current_group_id=$1 WHERE id=$2',
    [g.hiddenGroup, g.subjectId],
  );
  await message(g);
  expect(await visible(g.actor)).toEqual([]);
});
it('retains linked historical sessions whose subject differs after bind', async () => {
  const g = await graph();
  const oldSubject = await subject(g.actor, g.group);
  const oldSession = await session(g.actor, oldSubject, g.group);
  const id = await message({ ...g, sessionId: oldSession });
  expect(await visible(g.actor)).toEqual([id]);
});
it('administrator history bypass never bypasses tenant isolation', async () => {
  const local = await graph(true);
  const foreign = await graph(true);
  const id = await message({ ...local, group: local.hiddenGroup });
  await message(foreign);
  expect(await visible(local.actor)).toEqual([id]);
});
it('actual access grant removal changes the next snapshot without message mutation', async () => {
  const g = await graph();
  await message(g);
  await fixture.database.admin.query('DELETE FROM access.user_groups WHERE tenant_id=$1', [
    g.actor.tenantId,
  ]);
  expect(await visible(g.actor)).toEqual([]);
});

it('does not invent account associations for a NULL-group contact', async () => {
  const g = await graph();
  const contact = await subject(g.actor, null, 'contact');
  await message({ ...g, subjectId: contact, group: null });
  expect(await visible(g.actor)).toEqual([]);
});
it('retains microsecond timestamp and absent delivery status in canonical storage', async () => {
  const g = await graph();
  const id = await message(g);
  const result = await fixture.database.admin.query<{ stamp: string; status: string | null }>(
    "SELECT to_char(occurred_at AT TIME ZONE 'UTC','YYYY-MM-DD HH24:MI:SS.US') AS stamp,status FROM messaging.messages WHERE id=$1",
    [id],
  );
  expect(result.rows).toEqual([{ stamp: '2026-11-09 12:00:00.123456', status: null }]);
});
it('rejects account identity inconsistent with the canonical conversation', async () => {
  const g = await graph();
  await expect(message({ ...g, account: randomUUID() })).rejects.toMatchObject({ code: '23503' });
});
it('rejects a historical session belonging to a different tenant', async () => {
  const local = await graph();
  const foreign = await graph();
  const foreignSession = await session(foreign.actor, foreign.subjectId, foreign.group);
  await expect(message({ ...local, sessionId: foreignSession })).rejects.toMatchObject({
    code: '23503',
  });
});
