import { randomUUID } from 'node:crypto';
import { CurrentLocalOriginalSession } from '../../src/modules/identity/application/local-original-session.facade.js';
import {
  createLocalCredential,
  parseLocalCredential,
} from '../../src/modules/identity/infrastructure/local-auth-adapter.js';
import {
  deriveLocalSessionCsrf,
  hashLocalCsrf,
} from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import { afterAll, beforeAll, expect, it } from 'vitest';
import {
  openLocalAuthAcceptanceFixture,
  type LocalAuthAcceptanceFixture,
} from '../fixtures/local-auth-acceptance.js';
import { OriginalAdmissionProcess, scenario } from '../fixtures/original-session-admission.js';

let fixture: LocalAuthAcceptanceFixture;
let production: OriginalAdmissionProcess;
beforeAll(async () => {
  fixture = await openLocalAuthAcceptanceFixture();
  production = await OriginalAdmissionProcess.open(fixture.terminal.seed.database.runtimeUrl);
});
afterAll(async () => {
  await production.close();
  await fixture.close();
});
async function setup() {
  const s = await fixture.terminal.scenario();
  const reference = await production.capture(s);
  return { s: scenario(s), reference, targetId: s.targetId };
}
const changes = [
  [
    'logout state',
    'UPDATE identity.local_auth_sessions SET revoked_at=clock_timestamp() WHERE tenant_id=$1',
  ],
  [
    'session version',
    'UPDATE identity.local_auth_sessions SET row_version=row_version+1 WHERE tenant_id=$1',
  ],
  [
    'session revision',
    'UPDATE identity.local_auth_sessions SET auth_revision=auth_revision+1 WHERE tenant_id=$1',
  ],
  [
    'expiry',
    "UPDATE identity.local_auth_sessions SET created_at=clock_timestamp()-interval '2 seconds',expires_at=clock_timestamp()-interval '1 second' WHERE tenant_id=$1",
  ],
  [
    'user',
    'UPDATE identity.users SET enabled=false WHERE tenant_id=$1 AND id IN (SELECT user_id FROM identity.local_auth_sessions WHERE tenant_id=$1)',
  ],
  [
    'credential revision',
    'UPDATE identity.password_credentials SET credential_revision=credential_revision+1 WHERE tenant_id=$1',
  ],
  ['membership', 'UPDATE identity.memberships SET enabled=false WHERE tenant_id=$1'],
  [
    'membership revision',
    'UPDATE identity.memberships SET membership_revision=membership_revision+1 WHERE tenant_id=$1',
  ],
  [
    'workspace',
    "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=lifecycle_revision+1 WHERE id=$1",
  ],
] as const;

it.each(['shared', 'exclusive'])(
  'admits a captured original with real %s T10 and commits work',
  async (mode) => {
    const input = await setup();
    const run = production.start({ op: 'run', ...input, mode });
    expect(await run.done).toMatchObject({ ok: true, value: input.s.tenantId });
    expect(run.worked()).toBe(true);
    const row = await fixture.terminal.seed.database.admin.query<{ name: string }>(
      'SELECT name FROM identity.users WHERE id=$1',
      [input.targetId],
    );
    expect(row.rows[0]?.name).toBe('020 staged');
  },
);
it('uses original proof through actual session-lock checkout transactions', async () => {
  const input = await setup();
  expect(await production.start({ op: 'run', ...input, sessionLocks: true }).done).toMatchObject({
    ok: true,
  });
});
it.each(['plain', 'clone'])('rejects %s handles before user work', async (kind) => {
  const input = await setup();
  const run = production.start({ op: 'run', ...input, kind });
  expect(await run.done).toMatchObject({ ok: false });
  expect(run.worked()).toBe(false);
});
it('rejects another facade instance handle transported from a different process', async () => {
  const input = await setup();
  const core = fixture.terminal.core;
  const foreign = new CurrentLocalOriginalSession(core.authentication, core.reader, core.runner);
  const foreignProof = foreign.recover(input.reference);
  expect(foreign.owns(foreignProof)).toBe(true);
  const run = production.start({ op: 'run', ...input, kind: 'plain', reference: foreignProof });
  expect(await run.done).toMatchObject({ ok: false });
  expect(run.worked()).toBe(false);
});
it('treats a well-shaped recoverable forgery as provisional until awaited revalidation', async () => {
  const input = await setup();
  if (typeof input.reference !== 'object' || !input.reference) throw new Error('Missing reference');
  const run = production.start({
    op: 'run',
    ...input,
    reference: { ...input.reference, integrity: '0'.repeat(64) },
  });
  expect(await run.done).toMatchObject({ ok: false, code: 'SESSION_UNAVAILABLE' });
  expect(run.worked()).toBe(false);
});
it('rejects a reference borrowed from a foreign tenant lock plan before work', async () => {
  const input = await setup();
  const other = await setup();
  const run = production.start({ op: 'run', ...input, s: other.s });
  expect(await run.done).toMatchObject({ ok: false });
  expect(run.worked()).toBe(false);
});
it('requires genuine T10 before work even for a valid original reference', async () => {
  const input = await setup();
  const run = production.start({ op: 'run', ...input, noLocks: true });
  expect(await run.done).toMatchObject({ ok: false });
  expect(run.worked()).toBe(false);
});
it('does not grant the new proof local-cookie authentication purpose', async () => {
  const input = await setup();
  const run = production.start({ op: 'cookie-resolve', ...input });
  expect(await run.done).toMatchObject({ ok: false, code: 'SESSION_UNAVAILABLE' });
});
it('denies cloned scopes and closes real scopes after commit', async () => {
  const input = await setup();
  expect(await production.start({ op: 'run', ...input, cloneScope: true }).done).toMatchObject({
    ok: false,
  });
  expect(await production.start({ op: 'run', ...input }).done).toMatchObject({ ok: true });
  expect(await production.start({ op: 'closed-scope', ...input }).done).toMatchObject({
    ok: false,
  });
});
it.each(changes)(
  'denies current %s change in initial production admission before work',
  async (_name, statement) => {
    const input = await setup();
    await fixture.terminal.seed.database.admin.query(statement, [input.s.tenantId]);
    const run = production.start({ op: 'run', ...input });
    expect(await run.done).toMatchObject({ ok: false });
    expect(run.worked()).toBe(false);
  },
);
it.each(changes)(
  'rolls back staged work on %s change at the final production fence',
  async (_name, statement) => {
    const input = await setup();
    const run = production.start({ op: 'run', ...input, pause: true });
    await run.ready;
    try {
      await fixture.terminal.seed.database.admin.query(statement, [input.s.tenantId]);
    } finally {
      run.release();
    }
    expect(await run.done).toMatchObject({ ok: false });
    expect(run.worked()).toBe(true);
    const row = await fixture.terminal.seed.database.admin.query<{ name: string }>(
      'SELECT name FROM identity.users WHERE id=$1',
      [input.targetId],
    );
    expect(row.rows[0]?.name).not.toBe('020 staged');
  },
);
it('uses the fixed original expiry during work and rolls back without renewing it', async () => {
  const s = await fixture.terminal.scenario();
  await fixture.terminal.seed.database.admin.query(
    "UPDATE identity.local_auth_sessions SET expires_at=clock_timestamp()+interval '1 second' WHERE id=$1",
    [s.sessionId],
  );
  const reference = await production.capture(s);
  const run = production.start({
    op: 'run',
    s: scenario(s),
    reference,
    targetId: s.targetId,
    pause: true,
  });
  await run.ready;
  try {
    await fixture.terminal.seed.database.admin.query('SELECT pg_sleep(1.05)');
  } finally {
    run.release();
  }
  expect(await run.done).toMatchObject({ ok: false, code: 'SESSION_UNAVAILABLE' });
  const row = await fixture.terminal.seed.database.admin.query<{ name: string }>(
    'SELECT name FROM identity.users WHERE id=$1',
    [s.targetId],
  );
  expect(row.rows[0]?.name).not.toBe('020 staged');
  expect(await production.start({ op: 'run', s: scenario(s), reference }).done).toMatchObject({
    ok: false,
  });
});
it('orders original admission and commit before actual queued logout then rejects replay', async () => {
  const input = await setup();
  const run = production.start({ op: 'run', ...input, pause: true });
  const blocker = await run.ready;
  const loggingOut = production.start({ op: 'logout', ...input });
  try {
    await fixture.waitBlocked(blocker);
  } finally {
    run.release();
  }
  expect(await run.done).toMatchObject({ ok: true });
  expect(await loggingOut.done).toMatchObject({ ok: true });
  const replay = production.start({ op: 'run', ...input });
  expect(await replay.done).toMatchObject({ ok: false, code: 'SESSION_UNAVAILABLE' });
  expect(replay.worked()).toBe(false);
});
it('orders actual logout commit before queued original admission without entering work', async () => {
  const input = await setup();
  const loggingOut = production.start({ op: 'hold-logout', ...input });
  const blocker = await loggingOut.ready;
  const run = production.start({ op: 'run', ...input });
  try {
    await fixture.waitBlocked(blocker);
  } finally {
    loggingOut.release();
  }
  expect(await loggingOut.done).toMatchObject({ ok: true });
  expect(await run.done).toMatchObject({ ok: false, code: 'SESSION_UNAVAILABLE' });
  expect(run.worked()).toBe(false);
});
it('preserves ordinary cookie admission in the same production registry', async () => {
  const input = await setup();
  expect(await production.start({ op: 'run', ...input, kind: 'cookie' }).done).toMatchObject({
    ok: true,
  });
});

it('never substitutes another live login for the logged-out original session', async () => {
  const input = await setup();
  const cookie = createLocalCredential(input.s.tenantId);
  const second = {
    ...input.s,
    cookie,
    sessionId: randomUUID(),
    csrfToken: deriveLocalSessionCsrf(cookie),
  };
  await fixture.terminal.seed.database.admin.query(
    `INSERT INTO identity.local_auth_sessions(id,tenant_id,user_id,membership_id,token_hash,csrf_hash,
      credential_revision,auth_revision,membership_revision,row_version,expires_at)
     SELECT $1,tenant_id,user_id,membership_id,$2,$3,credential_revision,auth_revision,membership_revision,1,expires_at
     FROM identity.local_auth_sessions WHERE id=$4`,
    [
      second.sessionId,
      Buffer.from(parseLocalCredential(cookie).credentialHash, 'hex'),
      hashLocalCsrf(second.csrfToken),
      input.s.sessionId,
    ],
  );
  const otherReference = await production.capture(second);
  expect(await production.start({ op: 'logout', ...input }).done).toMatchObject({ ok: true });
  const run = production.start({ op: 'run', ...input });
  expect(await run.done).toMatchObject({ ok: false, code: 'SESSION_UNAVAILABLE' });
  expect(run.worked()).toBe(false);
  expect(
    await production.start({ op: 'run', s: second, reference: otherReference }).done,
  ).toMatchObject({ ok: true });
});
