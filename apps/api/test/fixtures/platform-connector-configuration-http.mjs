import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  address,
  admin,
  app,
  approvedEndpoint,
  auditFailure,
  call,
  canary,
  DatabaseRuntime,
  diagnostics,
  expectError,
  expectVersion,
  first,
  neighbor,
  other,
  persisted,
  PlatformConnectorAuditPort,
  primary,
  rejection,
  revocation,
  runId,
  save,
  second,
  tenant,
  uncertain,
  upstreamCalls,
} from './platform-connector-configuration-seed.mjs';

test('P04-01 authorized GET and PATCH use exactly the safe DTO and persist one scoped audit change', async () => {
  expectVersion(
    await call(primary, first, { headers: { origin: undefined, 'x-csrf-token': undefined } }),
    0,
    null,
  );
  expectVersion(await save(primary, first, 0), 1);
  expectVersion(await call(primary, first), 1);
  expectVersion(await call(neighbor, first), 0, null);
  const state = await persisted(primary);
  assert.equal(state.selection, '1');
  assert.equal(state.audit.length, 1);
  assert.equal(state.audit[0].actor_id, first.id);
  assert.equal(state.audit[0].version, '1');
  assert.match(state.audit[0].correlation_id, /^[0-9a-f-]{36}$/u);
});

test('P04-02 tenant admin, dialog bearer and mixed platform credentials cannot access configuration', async () => {
  const tenantActor = { headers: { cookie: tenant.cookie } };
  const path = '/api/v1/provider-accounts/' + tenant.accountId + '/logs';
  const tenantLogs = await fetch(address + path, { headers: tenantActor.headers });
  assert.equal(tenantLogs.status, 200);
  await tenantLogs.text();
  const platformLogs = await fetch(address + path, { headers: first.headers });
  assert.equal(platformLogs.status, 401);
  assert.equal((await platformLogs.json()).items, undefined);

  const bearer = { authorization: 'Bearer ' + canary };
  expectError(await call(primary, tenantActor), 401, 'SESSION_UNAVAILABLE');
  expectError(await save(primary, tenantActor, 1), 401, 'SESSION_UNAVAILABLE');
  expectError(await call(primary, undefined, { headers: bearer }), 401, 'SESSION_UNAVAILABLE');
  expectError(await call(primary, first, { headers: bearer }), 401, 'SESSION_UNAVAILABLE');
  expectVersion(await call(primary, first), 1);
});

test('P04-03 rejects cross-origin requests for reads and invalid Origin or CSRF for writes', async () => {
  const wrongOrigin = { origin: 'https://other.example.invalid' };
  expectError(await call(primary, first, { headers: wrongOrigin }), 401, 'SESSION_UNAVAILABLE');
  for (const headers of [
    wrongOrigin,
    { origin: undefined },
    { 'x-csrf-token': undefined },
    { 'x-csrf-token': second.headers['x-csrf-token'] },
  ]) {
    expectError(
      await call(primary, first, {
        method: 'PATCH',
        headers,
        body: { endpoint: approvedEndpoint, expectedVersion: 1 },
      }),
      401,
      'SESSION_UNAVAILABLE',
    );
  }
  expectVersion(await call(primary, first), 1);
});

test('P04-04 rejects malformed and off-catalog destinations and invalid DTOs before I/O', async () => {
  for (const endpoint of [
    'ftp://example.invalid',
    'http://user:' + canary + '@127.0.0.1',
    'http://127.0.0.1:1',
    approvedEndpoint + '/redirect',
    approvedEndpoint + '?raw=' + canary,
  ]) {
    expectError(await save(primary, first, 1, endpoint), 422, 'VALIDATION_FAILED');
  }
  for (const expectedVersion of [-1, 0.5, '1', 9007199254740992]) {
    expectError(await save(primary, first, expectedVersion), 422, 'VALIDATION_FAILED');
  }
  const body = { endpoint: approvedEndpoint, expectedVersion: 1, serviceCredential: canary };
  expectError(await call(primary, first, { method: 'PATCH', body }), 422, 'VALIDATION_FAILED');
  expectError(await call(primary, first, { suffix: '?tenant=ignored' }), 400, 'VALIDATION_FAILED');
  expectError(await call({ ...primary, provider: 'invalid' }, first), 422, 'VALIDATION_FAILED');
  expectError(
    await call({ ...primary, connectorId: runId + '-unconfigured' }, first),
    404,
    'RESOURCE_UNAVAILABLE',
  );
  assert.equal(upstreamCalls, 0);
  assert.equal((await persisted(primary)).audit.length, 1);
});

test('P04-05 concurrent insert and update each accept one CAS, followed by authorized GET recovery', async () => {
  for (const version of [0, 1]) {
    const results = await Promise.all([save(other, first, version), save(other, second, version)]);
    results.sort((left, right) => left.status - right.status);
    expectVersion(results[0], version + 1);
    expectError(results[1], 409, 'VERSION_CONFLICT');
    assert.equal(Object.keys(results[1].body).length, 1);
    expectVersion(await call(other, second), version + 1);
  }
  expectVersion(await save(neighbor, second, 0), 1);
  expectVersion(await call(primary, first), 1);
  assert.deepEqual(
    (await persisted(other)).audit.map((entry) => entry.version),
    ['1', '2'],
  );
});

test('P04-06 a definite PostgreSQL COMMIT rejection rolls back selection and staged Audit', async () => {
  await admin.query(
    "CREATE FUNCTION pg_temp_p04_reject() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION USING ERRCODE = '40001', MESSAGE = 'synthetic rejected commit'; END; $$",
  );
  await admin.query(
    'CREATE CONSTRAINT TRIGGER p04_rejected_commit AFTER INSERT ON connections.platform_connector_configurations DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION pg_temp_p04_reject()',
  );
  try {
    expectError(await save(rejection, first, 0), 503, 'DEPENDENCY_UNAVAILABLE');
    expectVersion(await call(rejection, first), 0, null);
    assert.deepEqual(await persisted(rejection), { selection: undefined, audit: [] });
  } finally {
    await admin.query(
      'DROP TRIGGER p04_rejected_commit ON connections.platform_connector_configurations',
    );
    await admin.query('DROP FUNCTION pg_temp_p04_reject()');
  }
});

test('P04-07 a lost COMMIT acknowledgement gives an uncertain result and GET finds the committed state once', async () => {
  const pool = app.get(DatabaseRuntime).pool;
  const checkout = pool.checkout.bind(pool);
  let lostAcknowledgements = 0;
  pool.checkout = async (signal) => {
    const active = await checkout(signal);
    const client = active.client;
    const query = client.query;
    let wroteSelection = false;
    client.query = async (sql, ...args) => {
      if (sql === 'ROLLBACK' || sql === 'COMMIT') client.query = query;
      const result = await query.call(client, sql, ...args);
      if (
        typeof sql === 'string' &&
        sql.startsWith('INSERT INTO connections.platform_connector_configurations')
      )
        wroteSelection = true;
      if (sql === 'COMMIT' && wroteSelection) {
        lostAcknowledgements += 1;
        throw new Error(canary);
      }
      return result;
    };
    return active;
  };
  try {
    expectError(await save(uncertain, first, 0), 409, 'COMMAND_OUTCOME_UNKNOWN');
  } finally {
    pool.checkout = checkout;
  }
  assert.equal(lostAcknowledgements, 1);
  expectVersion(await call(uncertain, second), 1);
  const state = await persisted(uncertain);
  assert.equal(state.selection, '1');
  assert.equal(state.audit.length, 1);
});

test('P04-08 revocation after Audit staging prevents COMMIT and protects GET recovery', async () => {
  const audit = app.get(PlatformConnectorAuditPort);
  const stageChange = audit.stageChange.bind(audit);
  audit.stageChange = async (...args) => {
    const result = await stageChange(...args);
    await admin.query(
      'UPDATE identity.platform_auth_sessions SET revoked_at=now(),row_version=row_version+1 WHERE id=$1',
      [second.sessionId],
    );
    return result;
  };
  try {
    expectError(await save(revocation, second, 0), 401, 'SESSION_UNAVAILABLE');
  } finally {
    audit.stageChange = stageChange;
  }
  expectError(await call(revocation, second), 401, 'SESSION_UNAVAILABLE');
  expectVersion(await call(revocation, first), 0, null);
  assert.deepEqual(await persisted(revocation), { selection: undefined, audit: [] });
});

test('P04-09 an isolated Audit failure keeps the selection and the next PATCH still audits', async () => {
  await admin.query('REVOKE INSERT ON TABLE audit.platform_connector_changes FROM mb4_runtime');
  try {
    expectVersion(await save(auditFailure, first, 0), 1);
    expectVersion(await call(auditFailure, first), 1);
    assert.deepEqual(await persisted(auditFailure), { selection: '1', audit: [] });
  } finally {
    await admin.query('GRANT INSERT ON TABLE audit.platform_connector_changes TO mb4_runtime');
  }
  expectVersion(await save(auditFailure, first, 1), 2);
  assert.deepEqual(
    (await persisted(auditFailure)).audit.map((entry) => entry.version),
    ['2'],
  );
});

test('P04-10 disabling the grant denies both routes and no private metadata reaches Audit or HTTP logs', async () => {
  await admin.query(
    'UPDATE identity.platform_grants SET enabled=false,grant_revision=2 WHERE principal_id=$1',
    [first.id],
  );
  expectError(await call(primary, first), 401, 'SESSION_UNAVAILABLE');
  expectError(await save(primary, first, 1), 401, 'SESSION_UNAVAILABLE');
  const audit = await admin.query(
    'SELECT * FROM audit.platform_connector_changes WHERE connector_id LIKE $1',
    [runId + '-%'],
  );
  assert.equal(audit.rows.length, 6);
  assert.ok(diagnostics.some((record) => record.errorCode === 'COMMAND_OUTCOME_UNKNOWN'));
  const evidence = JSON.stringify([audit.rows, diagnostics]);
  for (const secret of [
    canary,
    approvedEndpoint,
    first.credential,
    second.credential,
    first.headers['x-csrf-token'],
    second.headers['x-csrf-token'],
  ]) {
    assert.ok(!evidence.includes(secret));
  }
  assert.equal(upstreamCalls, 0);
});
