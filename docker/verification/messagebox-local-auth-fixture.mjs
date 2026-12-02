import {
  preflight,
  admit,
  reverseAdmit,
  permit,
  readNetworkContainer,
} from './messagebox-local-auth-network-admission.mjs';
import {
  writeOwnedJson,
  readControllerState,
  saveControllerState,
  admin,
  prepare,
  rateDigests,
  scrubPrivateInputs,
} from './messagebox-local-auth-database.mjs';
import { readFileSync, realpathSync, unlinkSync, existsSync, statSync } from 'node:fs';
import { resolve } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';

const keys = [
  'real',
  'invalid',
  'origin',
  'double',
  'pending',
  'timeout',
  'history',
  'revoke',
  'suspend',
  'v320',
  'v375',
  'v768',
  'v1024',
  'v1440',
];
const ownedTables = [
  'identity.local_auth_sessions',
  'identity.change_intent_receipts',
  'identity.change_intents',
  'identity.password_credentials',
  'access.user_send_policies',
  'access.authority_revisions',
  'identity.memberships',
  'identity.users',
  'audit.events',
];
function guard() {
  const runId = process.env.C_RUN_ID;
  if (process.getuid() === 0 || !/^c068_[a-z0-9_]{1,32}$/.test(runId ?? ''))
    throw new Error('Run rejected');
  const root = '.cache/messagebox-v4/MB4-068/' + runId;
  const secret = '.cache/messagebox-v4/MB4-068/controller-' + runId;
  if (process.env.MB4_RUN_DIR !== root || process.env.C_SECRET_DIR !== secret)
    throw new Error('Run binding rejected');
  for (const path of [root, secret])
    if (realpathSync(path) !== resolve(path)) throw new Error('Symlinked run');
  return { runId, root, secret, project: 'mb4-068-' + runId };
}
const config = guard();
function admitWeb() {
  const { endpoint } = readNetworkContainer(config, 'web');
  if (!/^10\.213\.95\.(?:[3-9]|1[0-3])$/.test(endpoint.IPAddress))
    throw new Error('Owned web address rejected');
  const value = readControllerState(config);
  value.webIp = endpoint.IPAddress;
  saveControllerState(config, value);
}
async function action(client, value, request) {
  if (request.runId !== value.runId || request.nonce !== value.nonce || !keys.includes(request.key))
    throw new Error('Control request rejected');
  const entry = value.cases[request.key];
  if (request.op === 'revoke') {
    const result = await client.query(
      'UPDATE identity.local_auth_sessions SET revoked_at=clock_timestamp(),row_version=row_version+1 WHERE tenant_id=$1 AND user_id=$2 AND revoked_at IS NULL RETURNING id',
      [entry.tenantId, entry.userId],
    );
    if (result.rowCount !== 1) throw new Error('Revoke fixture count mismatch');
  } else if (request.op === 'suspend') {
    const result = await client.query(
      "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=lifecycle_revision+1 WHERE id=$1 AND state='active' RETURNING id",
      [entry.tenantId],
    );
    if (result.rowCount !== 1) throw new Error('Suspend fixture count mismatch');
  } else throw new Error('Unsupported control operation');
}
async function serve() {
  const value = readControllerState(config);
  let ordinal = 0;
  const deadline = Date.now() + 240000;
  await admin(async (client) => {
    while (Date.now() < deadline) {
      const path = resolve(config.root, 'control/request.json');
      if (existsSync(path)) {
        if (statSync(path).size > 2048 || realpathSync(path) !== path)
          throw new Error('Unsafe control file');
        const request = JSON.parse(readFileSync(path, 'utf8'));
        unlinkSync(path);
        if (!Number.isSafeInteger(request.ordinal) || request.ordinal <= ordinal)
          throw new Error('Control replay rejected');
        ordinal = request.ordinal;
        let ok = false;
        try {
          await action(client, value, request);
          ok = true;
        } catch {
          /* sanitized result */
        }
        writeOwnedJson(resolve(config.root, 'control/result.json'), { ordinal, ok });
      }
      await delay(50);
    }
  });
}
async function cleanupRows(client, ids, rates) {
  for (const table of ownedTables) {
    await client.query('DELETE FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])', [ids]);
  }
  await client.query('DELETE FROM workspaces.workspaces WHERE id=ANY($1::uuid[])', [ids]);
  if (rates.ip)
    await client.query('DELETE FROM identity.local_auth_bootstraps WHERE ip_digest=$1', [rates.ip]);
  for (const digest of rates.buckets)
    await client.query('DELETE FROM identity.local_login_attempts WHERE bucket_digest=$1', [
      digest,
    ]);
  const residual = {};
  for (const table of ownedTables) {
    residual[table] = (
      await client.query(
        'SELECT count(*)::int AS count FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])',
        [ids],
      )
    ).rows[0].count;
  }
  residual.workspaces = (
    await client.query(
      'SELECT count(*)::int AS count FROM workspaces.workspaces WHERE id=ANY($1::uuid[])',
      [ids],
    )
  ).rows[0].count;
  residual.bootstraps = rates.ip
    ? (
        await client.query(
          'SELECT count(*)::int AS count FROM identity.local_auth_bootstraps WHERE ip_digest=$1',
          [rates.ip],
        )
      ).rows[0].count
    : null;
  residual.rateBuckets = (
    await client.query(
      'SELECT count(*)::int AS count FROM identity.local_login_attempts WHERE bucket_digest=ANY($1::bytea[])',
      [rates.buckets],
    )
  ).rows[0].count;
  return {
    status: Object.values(residual).every((n) => n === 0 || n === null) ? 'CLEAN' : 'RESIDUAL',
    residual,
  };
}
async function cleanup() {
  let result = { status: 'UNAVAILABLE', residual: null };
  try {
    const value = readControllerState(config);
    const ids = Object.values(value.cases).map((entry) => entry.tenantId);
    result = await admin((client) => cleanupRows(client, ids, rateDigests(value)));
  } finally {
    try {
      scrubPrivateInputs(config);
    } finally {
      writeOwnedJson(resolve(config.root, 'fixture-cleanup.json'), result);
    }
  }
  if (result.status !== 'CLEAN') throw new Error('Owned cleanup incomplete');
}
const operations = {
  prepare: () => prepare(config, keys),
  preflight: () => preflight(config),
  admit: () => admit(config),
  'reverse-admit': () => reverseAdmit(config),
  permit: () => permit(config),
  'admit-web': admitWeb,
  serve,
  cleanup,
};
try {
  if (!Object.hasOwn(operations, process.argv[2])) throw new Error('Unsupported fixture command');
  const operation = operations[process.argv[2]];
  if (!operation) throw new Error('Unsupported fixture command');
  await operation();
} catch {
  process.stderr.write('Owned local-auth fixture command failed; secret detail omitted\n');
  process.exitCode = 1;
}
