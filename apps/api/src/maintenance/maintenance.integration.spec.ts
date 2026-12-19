import { spawn } from 'node:child_process';
import { readFile, link, symlink, unlink, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, expect, it } from 'vitest';
import { z } from 'zod';
import { openDatabaseFixture, type DatabaseFixture } from '../../test/fixtures/database.js';
import { hash } from './maintenance-proof.js';

const schema = z.object({
  a: z.object({ tenantId: z.uuid(), actorId: z.uuid(), session: z.uuid() }),
  wa: z.uuid(),
  subject: z.uuid(),
  operation: z.uuid(),
  files: z
    .array(
      z.object({
        id: z.uuid(),
        path: z.string().regex(/^\/results\/media\/[a-f0-9-]{36}\/[a-f0-9]{64}$/u),
      }),
    )
    .length(2),
});
const planSchema = z.object({
  version: z.string().length(64),
  accountId: z.uuid(),
  old: z.literal(2),
  files: z.literal(2),
  preserved: z.literal(2),
});
let db: DatabaseFixture;
let ids: z.infer<typeof schema>;
let plan: z.infer<typeof planSchema>;
const entry = fileURLToPath(new URL('../../dist/maintenance/maintenance-main.js', import.meta.url));
const root = '/results/instance';
async function run(input: unknown) {
  const child = spawn(process.execPath, [entry, 'whatsapp'], {
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: db.runtimeUrl,
      MESSAGEBOX_MEDIA_STORAGE_ROOT: '/results/media',
    },
    timeout: 24000,
  });
  const result = new Promise<number | null>((resolve, reject) => {
    child.once('error', reject);
    child.once('close', (code) => {
      resolve(code);
    });
  });
  let out = '',
    err = '';
  child.stdout.on('data', (s: Buffer) => {
    out += s.toString();
  });
  child.stderr.on('data', (s: Buffer) => {
    err += s.toString();
  });
  child.stdin.end(JSON.stringify(input));
  return { code: await result, out: out.trim(), err };
}
const denied = { code: 65, out: '{"status":"refused"}', err: '' };
const apply = () => ({ mode: 'apply', version: plan.version });

async function snapshot() {
  const rows = await db.admin.query(
    'select row_to_json(m) v from messaging.messages m where tenant_id=$1 union all select row_to_json(a) from media.attachments a where tenant_id=$1 union all select row_to_json(t) from messaging.dialog_purge_tombstones t where tenant_id=$1 union all select row_to_json(e) from audit.events e where tenant_id=$1',
    [ids.a.tenantId],
  );
  return hash(JSON.stringify(rows.rows.map((row) => JSON.stringify(row)).sort()));
}

beforeAll(async () => {
  ids = schema.parse(JSON.parse(await readFile('/results/ids.json', 'utf8')));
  plan = planSchema.parse(JSON.parse(await readFile('/results/plan.json', 'utf8')));
  expect(plan.accountId).toBe(ids.wa);
  db = await openDatabaseFixture('generated');
}, 20000);
afterAll(async () => {
  await db.close();
});

it('matches a frozen preview and makes no write', async () => {
  const before = await snapshot();
  const result = await run({ mode: 'dry_run' });
  expect(result.code).toBe(0);
  expect(JSON.parse(result.out)).toMatchObject(plan);
  expect(await snapshot()).toBe(before);
}, 30000);

async function changed(statement: string, undo: string, values: readonly string[]) {
  const before = await snapshot();
  const original = await db.admin.query(statement, [...values]);
  expect(original.rowCount).toBe(1);
  try {
    expect(await run(apply())).toEqual(denied);
  } finally {
    await db.admin.query(undo, [...values]);
  }
  expect(await snapshot()).toBe(before);
}

it('revalidates membership on a separately signed account', async () => {
  await changed(
    "update identity.memberships set role='manager',has_owner_grant=false where user_id=$1",
    "update identity.memberships set role='tenant_admin',has_owner_grant=true where user_id=$1",
    [ids.a.actorId],
  );
}, 30000);
it('revalidates revoked session before revealing counts', async () => {
  await changed(
    'update identity.local_auth_sessions set revoked_at=now() where id=$1',
    'update identity.local_auth_sessions set revoked_at=null where id=$1',
    [ids.a.session],
  );
}, 30000);
it('rejects restart under the old review', async () => {
  await changed(
    'update connections.accounts set enabled=true where id=$1',
    'update connections.accounts set enabled=false where id=$1',
    [ids.wa],
  );
}, 30000);
it('rejects an unconfirmed stop even when disabled', async () => {
  await changed(
    "update connections.stop_intents set state='pending' where account_id=$1",
    "update connections.stop_intents set state='completed' where account_id=$1",
    [ids.wa],
  );
}, 30000);
it('checks microsecond cutoff before staging', async () => {
  await changed(
    "update connections.accounts set accept_messages_after=accept_messages_after+interval '1 microsecond' where id=$1",
    "update connections.accounts set accept_messages_after=accept_messages_after-interval '1 microsecond' where id=$1",
    [ids.wa],
  );
}, 30000);
it('rejects same-count replacement of an old message', async () => {
  await changed(
    "update messaging.messages set external_id='replacement' where account_id=$1 and external_id='legacy01'",
    "update messaging.messages set external_id='legacy01' where account_id=$1 and external_id='replacement'",
    [ids.wa],
  );
}, 30000);
it('denies a second active writer claim', async () => {
  await changed(
    "update messaging.inbound_streams set lease_expires_at=now()+interval '60 seconds' where account_id=$1",
    "update messaging.inbound_streams set lease_expires_at='2026-01-01T23:59:59.999999Z' where account_id=$1",
    [ids.wa],
  );
}, 30000);
it('blocks symlink substitution and hard-linked files', async () => {
  const first = ids.files.at(0)?.path ?? '';
  const second = ids.files.at(1)?.path ?? '';
  const parked = first + '.protected';
  await rename(first, parked);
  try {
    await symlink(second, first);
    expect(await run(apply())).toEqual(denied);
    await unlink(first);
    await link(second, first);
    expect(await run(apply())).toEqual(denied);
  } finally {
    await rename(parked, first);
  }
}, 60000);
it('requires controller evidence on disk and rejects a pending artifact', async () => {
  const path = (ids.files.at(0)?.path ?? '') + '.pending';
  await writeFile(path, 'changed', { flag: 'wx' });
  try {
    expect(await run(apply())).toEqual(denied);
  } finally {
    await unlink(path);
  }
  await writeFile(root + '/assigned-writer', 'unknown', { flag: 'wx' });
  try {
    expect(await run(apply())).toEqual(denied);
  } finally {
    await unlink(root + '/assigned-writer');
  }
}, 60000);
it('rolls back a failure after staging audit, ledger, files and tombstones', async () => {
  const before = await snapshot();
  await db.admin.query(
    "create function pg_temp_placeholder101() returns trigger language plpgsql as $$begin raise exception 'precommit'; end$$",
  );
  await db.admin.query(
    'create trigger before_commit_101 before delete on messaging.messages for each row execute function pg_temp_placeholder101()',
  );
  try {
    expect(await run(apply())).toEqual(denied);
  } finally {
    await db.admin.query(
      'drop trigger before_commit_101 on messaging.messages;drop function pg_temp_placeholder101()',
    );
  }
  expect(await snapshot()).toBe(before);
}, 30000);

it('rejects a live envelope even with a matching external id', async () => {
  const predicate = "where account_id=$1 and envelope#>>'{payload,external_message_id}'='legacy01'";
  const before = await snapshot();
  const alter = (source: string) =>
    db.admin.query(
      "update messaging.inbound_inbox set envelope=jsonb_set(envelope,'{payload,source}',to_jsonb($2::text)) " +
        predicate,
      [ids.wa, source],
    );
  expect((await alter('live')).rowCount).toBe(1);
  try {
    expect(await run({})).toEqual(denied);
  } finally {
    await alter('history');
  }
  expect(await snapshot()).toBe(before);
}, 30000);

it('denies a forged count and an unrecognized authority before returning a plan', async () => {
  const before = await snapshot();
  expect(await run({ mode: 'dry_run', old: 1, platformAdmin: true })).toEqual(denied);
  expect(await snapshot()).toBe(before);
}, 30000);

it('rejects first connection drift even when the legacy cutoff is unchanged', async () => {
  await changed(
    "update connections.provider_auth set first_connected_at=first_connected_at+interval '1 microsecond' where account_id=$1",
    "update connections.provider_auth set first_connected_at=first_connected_at-interval '1 microsecond' where account_id=$1",
    [ids.wa],
  );
}, 30000);
