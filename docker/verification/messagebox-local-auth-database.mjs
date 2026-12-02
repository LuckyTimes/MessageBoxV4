import { createRequire } from 'node:module';
import { randomBytes, randomUUID, createHmac, createHash } from 'node:crypto';
import { readFileSync, writeFileSync, renameSync, unlinkSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const requireApi = createRequire(resolve('apps/api/package.json'));
const { Client } = requireApi('pg');
const expectedTables = [
  'audit.events',
  'workspaces.workspaces',
  'access.account_assignment_states',
  'access.account_groups',
  'access.authority_revisions',
  'access.groups',
  'access.user_groups',
  'access.user_send_accounts',
  'access.user_send_policies',
  'access.change_intents',
  'identity.password_credentials',
  'identity.memberships',
  'identity.users',
  'identity.change_intents',
  'identity.change_intent_receipts',
  'identity.local_auth_sessions',
  'audit.platform_security_failures',
  'workspaces.provisioning_intents',
  'identity.local_login_attempts',
  'messaging.subjects',
  'messaging.contacts',
  'identity.local_auth_bootstraps',
  'audit.account_logs',
  'identity.platform_credentials',
  'identity.platform_grants',
  'identity.platform_principals',
  'identity.platform_auth_sessions',
  'messaging.conversations',
  'messaging.responsibilities',
  'messaging.messages',
  'messaging.message_reads',
  'messaging.provider_read_watermarks',
  'connections.accounts',
  'connections.stop_intents',
];
export function writeOwnedJson(path, value) {
  const temporary = path + '.tmp';
  writeFileSync(temporary, JSON.stringify(value), { mode: 0o600, flag: 'wx' });
  renameSync(temporary, path);
}
export function readControllerState(config) {
  const file = existsSync(resolve(config.secret, 'state.json'))
    ? 'state.json'
    : 'cleanup-ledger.json';
  return JSON.parse(readFileSync(resolve(config.secret, file), 'utf8'));
}
export function saveControllerState(config, value) {
  writeOwnedJson(resolve(config.secret, 'state.json'), value);
}
function canonical() {
  const bytes = readFileSync('.cache/messagebox-v4/MB4-020/runtime-fixture.json');
  if (
    createHash('sha256').update(bytes).digest('hex') !==
    '2cc16ed45d4fbb4295dafc16c4aa4bdebf0f157b6fb0838fb6daa3140fe51b02'
  )
    throw new Error('Canonical fixture drift');
  const value = JSON.parse(bytes);
  if (
    value.marker !== 'messagebox-synthetic-database-v1' ||
    value.generatedReceiptSha256 !==
      'e58eb8958dc7468967246ac362215d052b575ad768737db48e025f29f513cad6'
  )
    throw new Error('Fixture receipt rejected');
  for (const [key, role] of [
    ['adminUrl', 'mb4_fixture_admin'],
    ['runtimeUrl', 'mb4_runtime'],
  ]) {
    const url = new URL(value[key]);
    if (
      url.hostname !== '127.0.0.1' ||
      url.port !== '15433' ||
      url.pathname !== '/mb4_synthetic_verify' ||
      url.username !== role
    )
      throw new Error('Fixture target rejected');
  }
  return value;
}
export async function admin(work) {
  const client = new Client({
    connectionString: canonical().adminUrl,
    connectionTimeoutMillis: 5000,
    statement_timeout: 10000,
  });
  await client.connect();
  try {
    const identity = await client.query('SELECT current_database() AS db, current_user AS role');
    if (
      identity.rows[0]?.db !== 'mb4_synthetic_verify' ||
      identity.rows[0]?.role !== 'mb4_fixture_admin'
    )
      throw new Error('Actual DB identity rejected');
    const migrations = await client.query(
      'SELECT count(*)::int AS count FROM drizzle.__drizzle_migrations',
    );
    const tables = await client.query(
      'SELECT count(*)::int AS count FROM unnest($1::text[]) name WHERE to_regclass(name) IS NOT NULL',
      [expectedTables],
    );
    if (migrations.rows[0]?.count !== 16 || tables.rows[0]?.count !== 34)
      throw new Error('Generated schema drift');
    return await work(client);
  } finally {
    await client.end();
  }
}
async function seedCase(client, entry, hash) {
  await client.query(
    "INSERT INTO workspaces.workspaces(id,provisioning_operation_id,state,lifecycle_revision) VALUES($1,$2,'active',1)",
    [entry.tenantId, randomUUID()],
  );
  await client.query(
    "INSERT INTO identity.users(id,tenant_id,email,name,enabled) VALUES($1,$2,$3,'Synthetic browser user',true)",
    [entry.userId, entry.tenantId, entry.email],
  );
  await client.query(
    "INSERT INTO identity.memberships(id,tenant_id,user_id,role,enabled,has_owner_grant,config_version,membership_revision,auth_revision) VALUES($1,$2,$3,'manager',true,false,1,1,1)",
    [entry.membershipId, entry.tenantId, entry.userId],
  );
  await client.query(
    'INSERT INTO identity.password_credentials(id,tenant_id,user_id,encoded_hash,credential_revision) VALUES($1,$2,$3,$4,1)',
    [randomUUID(), entry.tenantId, entry.userId, hash],
  );
  await client.query(
    'INSERT INTO access.authority_revisions(id,tenant_id,access_revision) VALUES($1,$2,1)',
    [randomUUID(), entry.tenantId],
  );
  await client.query(
    "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'selected',1)",
    [randomUUID(), entry.tenantId, entry.userId],
  );
}
async function seedOwner(client, entry, hash) {
  await client.query(
    "INSERT INTO identity.users(id,tenant_id,email,name,enabled) VALUES($1,$2,$3,'Synthetic owner',true)",
    [entry.ownerUserId, entry.tenantId, entry.ownerUserId + '@example.invalid'],
  );
  await client.query(
    "INSERT INTO identity.memberships(id,tenant_id,user_id,role,enabled,has_owner_grant,config_version,membership_revision,auth_revision) VALUES($1,$2,$3,'tenant_admin',true,true,1,1,1)",
    [entry.ownerMembershipId, entry.tenantId, entry.ownerUserId],
  );
  await client.query(
    'INSERT INTO identity.password_credentials(id,tenant_id,user_id,encoded_hash,credential_revision) VALUES($1,$2,$3,$4,1)',
    [randomUUID(), entry.tenantId, entry.ownerUserId, hash],
  );
  await client.query(
    "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'selected',1)",
    [randomUUID(), entry.tenantId, entry.ownerUserId],
  );
}
function createSeed(config, keys) {
  const value = {
    runId: config.runId,
    nonce: randomBytes(16).toString('hex'),
    rateKey: randomBytes(32).toString('base64url'),
    cases: {},
    webIp: null,
  };
  for (const key of keys)
    value.cases[key] = {
      tenantId: randomUUID(),
      userId: randomUUID(),
      membershipId: randomUUID(),
      ownerUserId: randomUUID(),
      ownerMembershipId: randomUUID(),
      email: key + '.' + config.runId + '@example.invalid',
      password: randomBytes(24).toString('base64url'),
    };
  saveControllerState(config, value);
  return value;
}
async function seedAll(value) {
  const { PasswordCodecAdapter } = await import(
    pathToFileURL(
      resolve('apps/api/dist/modules/identity/infrastructure/password-codec.adapter.js'),
    ).href
  );
  const codec = new PasswordCodecAdapter();
  await admin(async (client) => {
    await client.query('BEGIN');
    try {
      for (const entry of Object.values(value.cases)) {
        await seedCase(client, entry, await codec.hash(entry.password));
        await seedOwner(client, entry, await codec.hash(randomBytes(24).toString('base64url')));
      }
      await client.query('COMMIT');
    } catch {
      await client.query('ROLLBACK');
      throw new Error('Owned seed failed');
    }
  });
}
function writeLoginInputs(config, value) {
  const cases = Object.fromEntries(
    Object.entries(value.cases).map(([key, entry]) => [
      key,
      {
        tenantId: entry.tenantId,
        email: entry.email,
        password: entry.password,
      },
    ]),
  );
  writeOwnedJson(resolve(config.root, 'login-input.json'), {
    runId: config.runId,
    nonce: value.nonce,
    cases,
  });
  const runtime = new URL(canonical().runtimeUrl);
  runtime.hostname = '127.0.0.1';
  runtime.port = '15434';
  writeFileSync(
    resolve(config.root, 'gate/db-proxy.mjs'),
    readFileSync('docker/verification/messagebox-local-auth-db-proxy.mjs'),
    { mode: 0o444, flag: 'wx' },
  );
  writeFileSync(
    resolve(config.secret, 'api.env'),
    [
      'NODE_ENV=test',
      'PORT=3000',
      'DATABASE_URL=' + runtime.href,
      'LOCAL_AUTH_PUBLIC_ORIGIN=http://web:8080',
      'LOCAL_AUTH_RATE_KEY=' + value.rateKey,
      '',
    ].join('\n'),
    { mode: 0o600, flag: 'wx' },
  );
}
export async function prepare(config, keys) {
  if (
    existsSync(resolve(config.secret, 'state.json')) ||
    existsSync(resolve(config.secret, 'cleanup-ledger.json'))
  )
    throw new Error('Existing owned seed');
  const value = createSeed(config, keys);
  await seedAll(value);
  writeLoginInputs(config, value);
}
export function rateDigests(value) {
  if (value.rates)
    return {
      ip: value.rates.ip ? Buffer.from(value.rates.ip, 'hex') : null,
      buckets: value.rates.buckets.map((entry) => Buffer.from(entry, 'hex')),
    };
  if (!value.webIp) return { ip: null, buckets: [] };
  const hmac = (message) =>
    createHmac('sha256', Buffer.from(value.rateKey, 'base64url'))
      .update(JSON.stringify(message))
      .digest();
  return {
    ip: hmac(['messagebox-v4/bootstrap-ip/v1', value.webIp]),
    buckets: Object.values(value.cases).map((entry) =>
      hmac(['messagebox-v4/login-attempt/v1', value.webIp, entry.email]),
    ),
  };
}
export function scrubPrivateInputs(config) {
  try {
    if (!existsSync(resolve(config.secret, 'state.json'))) return;
    const value = readControllerState(config);
    const rates = rateDigests(value);
    for (const entry of Object.values(value.cases)) delete entry.password;
    delete value.rateKey;
    value.rates = {
      ip: rates.ip?.toString('hex') ?? null,
      buckets: rates.buckets.map((entry) => entry.toString('hex')),
    };
    writeOwnedJson(resolve(config.secret, 'cleanup-ledger.json'), value);
    unlinkSync(resolve(config.secret, 'state.json'));
  } finally {
    for (const path of [
      resolve(config.root, 'login-input.json'),
      resolve(config.secret, 'api.env'),
    ]) {
      if (existsSync(path)) unlinkSync(path);
    }
  }
}
