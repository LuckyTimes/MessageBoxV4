import { execFileSync } from 'node:child_process';
import { randomBytes, randomUUID } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { openAccessFixture, type AccessFixture, type AccessScenario } from '../fixtures/access.js';

const childId = '120363000000000001@g.us';
type Target = Readonly<{ accountId: string; conversationId: string; subjectId: string }>;

async function seedChild(
  fixture: AccessFixture,
  actor: AccessScenario,
  input: Readonly<{ allowed: boolean; externalPeerId: string; kind: 'group' | 'direct' }>,
): Promise<Target> {
  const { admin } = fixture.database;
  const tenant = actor.tenantId;
  const group = randomUUID();
  const target = { accountId: randomUUID(), conversationId: randomUUID(), subjectId: randomUUID() };
  await admin.query('INSERT INTO access.groups(id, tenant_id, name) VALUES($1,$2,$3)', [
    group,
    tenant,
    'Synthetic community group',
  ]);
  if (input.allowed)
    await admin.query(
      'INSERT INTO access.user_groups(id, tenant_id, user_id, group_id) VALUES($1,$2,$3,$4)',
      [randomUUID(), tenant, actor.actorId, group],
    );
  await admin.query(
    `INSERT INTO connections.accounts
      (id,tenant_id,provider,name,enabled,archived,config_version,account_generation,resource_revision)
      VALUES($1,$2,'whatsapp','Synthetic account',true,false,3,4,5)`,
    [target.accountId, tenant],
  );
  await admin.query(
    `INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id,dialog_generation)
      VALUES($1,$2,'conversation','Synthetic child',$3,7)`,
    [target.subjectId, tenant, group],
  );
  await admin.query(
    `INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind)
      VALUES($1,$2,$3,$4,$5,$6,$7)`,
    [
      target.conversationId,
      tenant,
      target.subjectId,
      target.accountId,
      childId,
      {
        messenger: 'whatsapp',
        external_peer_id: input.externalPeerId,
        username: null,
        phone: null,
      },
      input.kind,
    ],
  );
  return target;
}

const probe = `
import 'reflect-metadata';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { and, eq, sql } from 'drizzle-orm';
import { AppModule } from './dist/app.module.js';
import { AccessFacade, AccessReadFacade } from './dist/modules/access/index.js';
import { LocalAuthenticationFacade } from './dist/modules/identity/index.js';
import { CommunityDialogReader, MessagingModule, SessionStateReader } from './dist/modules/messaging/index.js';
import { TransactionRunner } from './dist/platform/database/transaction-runner.js';
import { DATABASE } from './dist/platform/database/transaction.js';
import { PostgresCommunitySnapshots } from './dist/modules/media/infrastructure/communities-adapter.js';
import { subjects } from './dist/modules/messaging/infrastructure/persistence/subjects.table.js';
import { conversations } from './dist/modules/messaging/infrastructure/persistence/conversations.table.js';

const chunks = [];
for await (const chunk of process.stdin) chunks.push(chunk);
const { a, b, known, denied, foreign, badIdentity, direct, childId, phase } =
  JSON.parse(Buffer.concat(chunks).toString('utf8'));
const app = await NestFactory.createApplicationContext(AppModule, {
  logger: false, abortOnError: false,
});
try {
  const reader = app.select(MessagingModule).get(CommunityDialogReader, { strict: true });
  const auth = app.get(LocalAuthenticationFacade);
  const transactions = app.get(TransactionRunner);
  const access = app.get(AccessFacade);
  const plans = app.get(AccessReadFacade);
  const db = app.get(DATABASE);
  function fence(tenantId, rank, namespace, resourceId, mode = 'shared') {
    return { rank, namespace, tenantId, resourceId, mode };
  }
  const subjectLock = (tenant, id, mode) => fence(tenant, 30, 'messaging-subject', id, mode);
  const local = { kind: 'local_cookie', subjectId: null };
  const scoped = subjectId => ({ kind: 'dialog_iframe', subjectId });
  function account(tenant, target) {
    return { tenantId: tenant, accountId: target.accountId, provider: 'whatsapp',
      accountGeneration: 4, configVersion: 3, resourceRevision: 5 };
  }
  async function run(actor, input, locks, work, nowait = false) {
    const tenant = actor.tenantId;
    const proof = await auth.verifyCookie(actor.cookie);
    return transactions.run({
      admission: proof, operationId: randomUUID(),
      locks: [fence(tenant, 10, 'tenant-authority', tenant),
        fence(tenant, 20, 'connections-account', input.account.accountId), ...locks],
      ...(nowait ? { lockWait: 'nowait' } : {}),
    }, async scope => {
      const context = await access.resolveCurrentContext(scope, { kind: 'local_cookie', proof });
      const readPlan = await plans.create(scope, context);
      return work(scope, { ...input, readPlan }, proof);
    });
  }
  const input = { account: account(a.tenantId, known), childId, subjectScope: local };
  const find = (scope, lookup) => reader.findAllowed(scope, lookup);
  const discover = (scope, lookup) => reader.discoverSubjectLock(scope, lookup);
  const lock = await run(a, input, [], discover);
  const expectedLock = subjectLock(a.tenantId, known.subjectId);
  const exclusive = subjectLock(a.tenantId, known.subjectId, 'exclusive');
  const updateSubject = (scope, values) => db.resolve(scope, transactions.assertActive(scope, exclusive))
    .update(subjects).set(values).where(and(eq(subjects.tenantId, a.tenantId), eq(subjects.id, known.subjectId)));
  const projection = { account: input.account, childId, subjectId: known.subjectId,
    conversationId: known.conversationId, dialogGeneration: 7, kind: 'group', archived: false };
  const read = (patch, chosen = expectedLock) => run(a, { ...input, ...patch },
    [chosen], find);
  if (phase === 'matrix') {
    assert.deepEqual(lock, expectedLock, 'discovery returns T30 only');
    assert.deepEqual(await read({}), projection, 'opens known group before any writes');
    assert.equal(await run(a, input, [], find), null, 'requires planned T30');
    assert.deepEqual(await read({ subjectScope: scoped(known.subjectId) }), projection,
      'trusted dialog scope permits its own subject');
    assert.equal(await read({ subjectScope: scoped(denied.subjectId) }), null,
      'trusted dialog scope denies cross-subject even when ACL permits the target');
    assert.equal(await run(a, { ...input, subjectScope: scoped(denied.subjectId) }, [], discover),
      null, 'cross-subject discovery returns no lock key');
    assert.equal(await read({ childId: '120363000000000009@g.us' }), null, 'unknown child');
    assert.equal(await read({ childId: childId.slice(0, -5) }), null, 'requires exact native JID');
    assert.equal(await read({ childId: childId + '\\n' }), null, 'rejects trailing newline');
    const otherAccount = { ...input.account, accountId: randomUUID() };
    assert.equal(await read({ account: otherAccount }), null, 'rejects account mismatch');
    assert.equal(await read({ account: { ...input.account, accountGeneration: 3 } }), null,
      'rejects prior account generation');
    for (const [target, reason] of [[denied, 'current group ACL'], [badIdentity, 'native peer'],
      [direct, 'conversation kind']]) {
      assert.equal(await read({ account: account(a.tenantId, target) },
        subjectLock(a.tenantId, target.subjectId)), null, reason);
    }
    assert.equal(await read({ account: account(b.tenantId, foreign) }), null, 'foreign tenant');
    assert.equal(await read({ account: account(a.tenantId, foreign) }), null,
      'foreign account with substituted tenant');
    assert.equal((await run(b, { ...input, account: account(b.tenantId, foreign) },
      [subjectLock(b.tenantId, foreign.subjectId)], find)).subjectId, foreign.subjectId,
      'an identical JID opens only within its own tenant and account');
    const prior = await run(a, input, [], (_scope, lookup) => lookup.readPlan);
    await run(a, input, [lock], async (scope, lookup, proof) => {
      assert.equal(await reader.findAllowed(scope, { ...lookup, readPlan: prior }), null);
      assert.equal(await reader.findAllowed(scope, { ...lookup, readPlan: {} }), null);
      await assert.rejects(access.resolveCurrentContext(scope, { kind: 'platform', proof }),
        { code: 'DEPENDENCY_UNAVAILABLE' }, 'local credentials cannot admit a platform principal');
    });
  } else if (phase === 'readback') {
    const states = app.get(SessionStateReader);
    const load = states.find.bind(states);
    const rollback = new Error('synthetic fault rolled back');
    await assert.rejects(run(a, input, [], async scope => {
      const store = new PostgresCommunitySnapshots(db, transactions);
      const root = { account: input.account, rootId: '100@g.us', rootRevision: 7 };
      const provenance = { runtimeEpoch: 'a'.repeat(64), observationRevision: 37 };
      const snapshot = { root, generation: 1, title: null, children: [], provenance };
      assert.equal(await store.publish(scope, { expectedGeneration: 0, snapshot }), true);
      assert.equal(await store.publish(scope, { expectedGeneration: 1, snapshot: { ...snapshot, generation: 2 } }), true);
      assert.deepEqual(await store.latest(scope, root), snapshot, 'empty tree replay retains its local generation');
      throw rollback;
    }), error => error === rollback);
    for (const fault of ['identity', 'generation']) {
      states.find = async (scope, plan, id) => {
        const state = await load(scope, plan, id);
        assert.equal(state.dialog_generation, 7);
        const connection = db.resolve(scope, transactions.assertActive(scope, exclusive));
        if (fault === 'identity') {
          await connection.update(conversations).set({
            identity: { messenger: 'whatsapp', external_peer_id: '120363000000000999@g.us' },
          }).where(and(eq(conversations.tenantId, a.tenantId),
            eq(conversations.id, known.conversationId)));
        } else {
          await updateSubject(scope, { dialogGeneration: 8 });
        }
        return state;
      };
      await assert.rejects(run(a, input, [exclusive], async (scope, lookup) => {
        assert.equal(await find(scope, lookup), null, 'rejects changed ' + fault + ' after state read');
        throw rollback;
      }), error => error === rollback);
    }
    states.find = load;
    assert.deepEqual(await read({}), projection, 'fresh read sees rolled-back data');
  } else {
    const staged = Promise.withResolvers();
    const finish = Promise.withResolvers();
    const writer = run(a, input, [exclusive], async scope => {
      await updateSubject(scope, { archivedAt: sql.raw('now()'), dialogGeneration: 8 });
      staged.resolve();
      await finish.promise;
    });
    try {
      await Promise.race([staged.promise, writer]);
      await assert.rejects(run(a, input, [lock], find, true), { code: 'TRANSACTION_BUSY' });
    } finally {
      finish.resolve();
      await writer;
    }
    assert.equal(await read({}), null, 'late commit wins before read, stale T30 key cannot revive it');
    assert.equal(await run(a, input, [], discover), null, 'archived child has no discovery key');
    await run(a, input, [exclusive], scope => updateSubject(scope, { archivedAt: null, dialogGeneration: 9 }));
    assert.deepEqual(await read({}), { ...projection, dialogGeneration: 9 }, 'current generation');
  }
  process.stdout.write('PASS ' + phase + '\\n');
} finally {
  await app.close();
}
`;

async function fingerprint(
  fixture: AccessFixture,
  lifecycleSubject?: string,
): Promise<readonly unknown[]> {
  const tables = (
    'access.authority_revisions access.user_groups identity.local_auth_sessions connections.accounts ' +
    'integrations.dialog_launches media.community_snapshots messaging.subjects messaging.conversations ' +
    'messaging.responsibilities messaging.messages messaging.message_reads messaging.dialog_commands ' +
    'messaging.send_attempts messaging.outgoing_outbox messaging.change_intents'
  ).split(' ');
  return Promise.all(
    tables.map(async (table) => {
      const row =
        table === 'messaging.subjects'
          ? "CASE WHEN id=$2::uuid THEN to_jsonb(t)-'archived_at'-'dialog_generation' ELSE to_jsonb(t) END"
          : 'to_jsonb(t)';
      const result = await fixture.database.admin.query<{ count: number; hash: string }>(
        `SELECT count(*)::int AS count, encode(sha256(convert_to(
        coalesce(jsonb_agg(${row} ORDER BY (${row})::text), '[]')::text, 'UTF8')), 'hex') AS hash
        FROM ${table} t WHERE tenant_id=ANY($1::uuid[])`,
        table === 'messaging.subjects'
          ? [fixture.trackedTenantIds, lifecycleSubject ?? null]
          : [fixture.trackedTenantIds],
      );
      return result.rows;
    }),
  );
}

it('reads only a current allowed WhatsApp child and fences a late archive commit', async () => {
  const fixture = await openAccessFixture();
  const manager = { role: 'manager', actorOwner: false } as const;
  try {
    const a = await fixture.seed(manager);
    const b = await fixture.seed(manager);
    const group = { allowed: true, externalPeerId: childId, kind: 'group' } as const;
    const known = await seedChild(fixture, a, group);
    const denied = await seedChild(fixture, a, { ...group, allowed: false });
    const foreign = await seedChild(fixture, b, group);
    const badIdentity = await seedChild(fixture, a, { ...group, externalPeerId: '127-1@g.us' });
    const direct = await seedChild(fixture, a, { ...group, kind: 'direct' });
    const inputs = { a, b, known, denied, foreign, badIdentity, direct, childId };

    function exercise(phase: 'matrix' | 'readback' | 'race'): void {
      const result = execFileSync(process.execPath, ['--input-type=module', '--eval', probe], {
        cwd: fileURLToPath(new URL('../../', import.meta.url)),
        input: JSON.stringify({ ...inputs, phase }),
        encoding: 'utf8',
        timeout: 20_000,
        env: {
          NODE_ENV: 'test',
          DATABASE_URL: fixture.database.runtimeUrl,
          HISTORY_CURSOR_KEY: randomBytes(32).toString('base64url'),
          LIST_CURSOR_KEY: randomBytes(32).toString('base64url'),
        },
      });
      expect(result.trim()).toBe('PASS ' + phase);
    }
    const before = await fingerprint(fixture);
    exercise('matrix');
    expect(await fingerprint(fixture)).toEqual(before);
    exercise('readback');
    expect(await fingerprint(fixture)).toEqual(before);
    const beforeRace = await fingerprint(fixture, known.subjectId);
    exercise('race');
    expect(await fingerprint(fixture, known.subjectId)).toEqual(beforeRace);
    expect(
      (
        await fixture.database.admin.query(
          'SELECT archived_at, dialog_generation::text AS generation FROM messaging.subjects WHERE id=$1',
          [known.subjectId],
        )
      ).rows,
    ).toEqual([{ archived_at: null, generation: '9' }]);
  } finally {
    const { admin } = fixture.database;
    for (const table of ['messaging.conversations', 'messaging.subjects', 'connections.accounts'])
      await admin.query('DELETE FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])', [
        fixture.trackedTenantIds,
      ]);
    await fixture.close();
  }
}, 60_000);
