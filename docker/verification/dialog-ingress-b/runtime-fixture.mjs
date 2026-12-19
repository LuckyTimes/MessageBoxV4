import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
import { createHash, createHmac, randomUUID, randomBytes } from 'node:crypto';
import assert from 'node:assert/strict';
const require = createRequire(new URL('../../../apps/api/package.json', import.meta.url));
require('reflect-metadata');
const { Client } = require('pg');
const { Module, VersioningType } = require('@nestjs/common');
const { NestFactory } = require('@nestjs/core');
const root = '../../../apps/api/dist/';
const browserOrigin = 'https://gateway084.test:8443';
const { AppModule } = await import(root + 'app.module.js');
const { AppConfig } = await import(root + 'platform/config/app-config.js');
const { ConfigModule } = await import(root + 'platform/config/config.module.js');
const { DomainExceptionFilter } = await import(root + 'platform/http/errors.js');
const { StructuredLogger } = await import(root + 'platform/logging/logger.js');
const { createLocalCredential } = await import(
  root + 'modules/identity/infrastructure/local-auth-adapter.js'
);
const { deriveLocalSessionCsrf, hashLocalCsrf } = await import(
  root + 'modules/identity/infrastructure/local-auth-csrf.js'
);
const { PasswordCodecAdapter } = await import(
  root + 'modules/identity/infrastructure/password-codec.adapter.js'
);
const directory = '.cache/messagebox-v4/MB4-020';
const manifest = JSON.parse(await readFile(directory + '/runtime-fixture.json', 'utf8'));
assert.equal(manifest.marker, 'messagebox-synthetic-database-v1');
assert.match(manifest.runId, /^mb4-dialog-b-[a-z0-9]+-(stock|owning|rollback|local)$/);
assert.equal(manifest.database, 'mb4_synthetic_verify');
assert.match(manifest.generatedBatch, /^[0-9]+(_[0-9]+)+$/);
const suffix = manifest.generatedBatch === '022_023_028' ? '' : '-' + manifest.generatedBatch;
const receipt = await readFile(directory + '/generated-batch' + suffix + '.json');
assert.equal(createHash('sha256').update(receipt).digest('hex'), manifest.generatedReceiptSha256);
assert.equal(JSON.parse(receipt).batch, manifest.generatedBatch);
const verification = JSON.parse(
  await readFile(directory + '/migration-verification' + suffix + '.json', 'utf8'),
);
assert.equal(verification.status, 'PASS');
assert.equal(verification.database, manifest.database);
assert.equal(verification.receiptSha256, manifest.generatedReceiptSha256);
for (const [key, role] of [
  ['adminUrl', 'mb4_fixture_admin'],
  ['runtimeUrl', 'mb4_runtime'],
]) {
  const url = new URL(manifest[key]);
  assert.equal(url.host, '127.0.0.1:15433');
  assert.equal(url.protocol, 'postgres:');
  assert.equal(url.pathname, '/mb4_synthetic_verify');
  assert.equal(url.username, role);
  assert.equal(url.search + url.hash, '');
  url.hostname = 'dialog-db';
  if (key === 'adminUrl') url.searchParams.set('application_name', 'mb4084_fixture');
  manifest[key] = url.href;
}
const runtimeUrl = new URL(manifest.runtimeUrl);
runtimeUrl.searchParams.set('application_name', 'mb4083-' + randomUUID());
Module({
  providers: [
    {
      provide: AppConfig,
      useValue: new AppConfig({
        NODE_ENV: 'test',
        DATABASE_URL: runtimeUrl.href,
        LOCAL_AUTH_PUBLIC_ORIGIN: browserOrigin,
        HISTORY_CURSOR_KEY: randomBytes(32).toString('base64url'),
        LIST_CURSOR_KEY: randomBytes(32).toString('base64url'),
        LOCAL_AUTH_RATE_KEY: randomBytes(32).toString('base64url'),
      }),
    },
  ],
  exports: [AppConfig],
})(ConfigModule);
export async function open() {
  const admin = new Client({ connectionString: manifest.adminUrl });
  await admin.connect();
  try {
    assert.equal(
      (await admin.query('SELECT current_database() AS name')).rows[0].name,
      manifest.database,
    );
    const migrations = await admin.query(
      'SELECT id,hash,created_at FROM drizzle.__drizzle_migrations ORDER BY id',
    );
    assert.deepEqual(migrations.rows, verification.migrations, 'Applied migration ledger mismatch');
  } catch (error) {
    await admin.end();
    throw error;
  }
  const logs = [];
  const logger = Object.fromEntries(
    ['log', 'error', 'warn', 'debug', 'verbose', 'fatal'].map((k) => [k, (...a) => logs.push(a)]),
  );
  const app = await NestFactory.create(AppModule, { logger, abortOnError: false });
  const filter = app.get(DomainExceptionFilter);
  const structured = app.get(StructuredLogger);
  app.use((req, res, next) => {
    const id = filter.assignCorrelation(req);
    structured.observeHttp(res, id, () => filter.errorCode(req));
    next();
  });
  app.useGlobalFilters(filter);
  (await import(root + 'modules/messaging/index.js')).registerContactBodyParsers(app);
  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.enableCors({ origin: [...app.get(AppConfig).corsOrigins] });
  await app.listen(0, '127.0.0.1');
  const base = await app.getUrl();
  const tenants = [];
  const encoded = await new PasswordCodecAdapter().hash('synthetic082-only-password');
  async function seed(role = 'tenant_admin') {
    const s = {
      tenantId: randomUUID(),
      actorId: randomUUID(),
      targetId: randomUUID(),
      sessionId: randomUUID(),
      membershipId: randomUUID(),
    };
    tenants.push(s.tenantId);
    s.cookie = createLocalCredential(s.tenantId);
    s.csrf = deriveLocalSessionCsrf(s.cookie);
    await admin.query(
      "INSERT INTO identity.users(id,tenant_id,email,name,enabled) VALUES($1,$2,$3,'Admin082',true),($4,$2,$5,'Target082',true)",
      [
        s.actorId,
        s.tenantId,
        s.actorId + '@invalid.test',
        s.targetId,
        s.targetId + '@invalid.test',
      ],
    );
    await admin.query(
      "INSERT INTO identity.memberships(id,tenant_id,user_id,role,enabled,has_owner_grant,config_version,membership_revision,auth_revision) VALUES($1,$2,$3,$4,true,$5,1,1,1),($6,$2,$7,'manager',true,false,1,1,1)",
      [
        s.membershipId,
        s.tenantId,
        s.actorId,
        role,
        role === 'tenant_admin',
        randomUUID(),
        s.targetId,
      ],
    );
    await admin.query(
      'INSERT INTO identity.password_credentials(id,tenant_id,user_id,encoded_hash,credential_revision) VALUES($1,$2,$3,$4,1),($5,$2,$6,$4,1)',
      [randomUUID(), s.tenantId, s.actorId, encoded, randomUUID(), s.targetId],
    );
    await admin.query(
      "INSERT INTO workspaces.workspaces(id,provisioning_operation_id,state,lifecycle_revision) VALUES($1,$2,'active',1)",
      [s.tenantId, randomUUID()],
    );
    await admin.query(
      'INSERT INTO access.authority_revisions(id,tenant_id,access_revision) VALUES($1,$2,1)',
      [randomUUID(), s.tenantId],
    );
    await admin.query(
      "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'selected',1)",
      [randomUUID(), s.tenantId, s.actorId],
    );
    await admin.query(
      "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'selected',1)",
      [randomUUID(), s.tenantId, s.targetId],
    );
    const tokenHash = createHash('sha256').update(s.cookie, 'ascii').digest();
    await admin.query(
      "INSERT INTO identity.local_auth_sessions(id,tenant_id,user_id,membership_id,token_hash,csrf_hash,credential_revision,auth_revision,membership_revision,row_version,expires_at) VALUES($1,$2,$3,$4,$5,$6,1,1,1,1,now()+interval '1 hour')",
      [s.sessionId, s.tenantId, s.actorId, s.membershipId, tokenHash, hashLocalCsrf(s.csrf)],
    );
    return s;
  }
  async function http(s, method, path, body, extra = {}) {
    const response = await fetch(base + '/api/v1/' + path, {
      method,
      headers: {
        'content-type': 'application/json',
        origin: browserOrigin,
        ...(s ? { cookie: 'mb_session=' + s.cookie, 'x-csrf-token': s.csrf } : {}),
        ...extra,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
    const text = await response.text();
    return {
      status: response.status,
      body: text ? JSON.parse(text) : null,
    };
  }
  async function close() {
    await app.close();
    for (const tenant of tenants) {
      const emailRow = await admin.query(
        "SELECT email FROM identity.users WHERE tenant_id=$1 AND name='Admin082'",
        [tenant],
      );
      for (const { email } of emailRow.rows) {
        const key = app.get(AppConfig).localAuthRateKey;
        const digest = createHmac('sha256', Buffer.from(key, 'base64url'))
          .update(JSON.stringify(['messagebox-v4/login-attempt/v1', '127.0.0.1', email]), 'utf8')
          .digest();
        await admin.query('DELETE FROM identity.local_login_attempts WHERE bucket_digest=$1', [
          digest,
        ]);
      }
    }
    await cleanup(admin, tenants);
    await admin.end();
  }
  return { admin, logs, seed, http, close };
}

async function cleanup(admin, tenants) {
  for (const table of [
    'integrations.dialog_launches',
    'messaging.channel_consents',
    'messaging.transfer_reply_accounts',
    'messaging.messages',
    'messaging.dialog_commands',
    'messaging.change_intents',
    'messaging.responsibilities',
    'messaging.conversations',
    'messaging.contacts',
    'messaging.subjects',
    'access.account_groups',
    'connections.accounts',
    'access.account_assignment_states',
    'access.user_groups',
    'access.groups',
    'integrations.cabinet_revocations',
    'integrations.cabinet_launches',
    'integrations.change_intent_receipts',
    'integrations.change_intents',
    'integrations.mappings',
    'integrations.configurations',
    'identity.local_auth_sessions',
    'identity.change_intent_receipts',
    'identity.change_intents',
    'identity.password_credentials',
    'identity.memberships',
    'identity.users',
    'access.change_intents',
    'access.user_send_accounts',
    'access.user_send_policies',
    'access.authority_revisions',
    'audit.events',
  ]) {
    await admin.query('DELETE FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])', [tenants]);
    assert.equal(
      (
        await admin.query(
          'SELECT count(*)::int AS n FROM ' + table + ' WHERE tenant_id=ANY($1::uuid[])',
          [tenants],
        )
      ).rows[0].n,
      0,
    );
  }
  await admin.query('DELETE FROM workspaces.workspaces WHERE id=ANY($1::uuid[])', [tenants]);
}
