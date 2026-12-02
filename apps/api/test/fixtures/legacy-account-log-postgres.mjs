import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  a,
  address,
  admin,
  assertStages,
  audit,
  b,
  boundary,
  carrierCount,
  conflict,
  digest,
  invalid,
  later,
  max,
  min,
  operations,
  page,
  privateCanary,
  rejects,
  rejectVariations,
  row,
  runtime,
  sameRows,
  scenario,
  scopeDenied,
  sourceDatabaseId,
  stage,
  time,
  transaction,
} from './legacy-account-log-scope.mjs';

let expected;

scenario('L01 signed bigint and exact V3 metadata', async () => {
  const tied = Array.from({ length: 54 }, (_, index) =>
    row(a.mapping, String(index + 1), {
      operation: operations[index % operations.length],
      direction: ['inbound', 'outbound', 'system'][index % 3],
      outcome: ['success', 'pending', 'error', 'info'][index % 4],
      level: ['info', 'warning', 'error'][index % 3],
    }),
  );
  const newest = row(a.mapping, '0', { occurred_at: later, operation: 'historical_event' });
  const high = row(a.mapping, max, { dedupe_key: digest });
  const low = row(a.mapping, min, {
    dedupe_key: 'f'.repeat(32),
    code: 'operation_rejected',
    http_status: 599,
  });
  tied[0].dedupe_key = 'a'.repeat(64);
  expected = [newest, high, ...tied.toReversed(), low];
  await assertStages(a, expected.toReversed(), 'staged');
  assert.ok((await carrierCount()) === 57, 'Expected one carrier row per source row');
});

scenario('L02 private page preserves 1µs and uses bigint to break equal timestamps', async () => {
  const first = await page(a);
  const second = await page(a, boundary(first.at(-1)));
  sameRows(first, expected.slice(0, 50));
  sameRows(second, expected.slice(50));
  assert.ok((await page(a, boundary(second.at(-1)))).length === 0, 'No trailing rows');
});

scenario('L03 exact repeat inserts zero rows and keeps private readback unchanged', async () => {
  const before = await carrierCount();
  await assertStages(a, expected, 'exact_repeat');
  assert.ok((await carrierCount()) === before, 'Exact repeat cannot add a row');
  sameRows(await page(a), expected.slice(0, 50));
});

scenario('L04 foreign company and mismatched source account fail before any mutation', async () => {
  const before = await carrierCount();
  await rejects(stage(a, row(b.mapping, '60')), scopeDenied);
  await rejects(
    stage(a, row(a.mapping, '60', { account_id: b.mapping.sourceAccountId })),
    scopeDenied,
  );
  await rejects(
    stage(a, row(a.mapping, '60', { company_id: b.mapping.sourceCompanyId })),
    scopeDenied,
  );
  assert.ok((await carrierCount()) === before, 'Source mismatches cannot add a row');
});

scenario('L05 denies foreign or absent current mappings', async () => {
  const before = await carrierCount();
  await rejects(stage(a, row(b.mapping, '61'), b.mapping), scopeDenied);
  await rejects(
    stage(a, row(a.mapping, '61'), { ...a.mapping, accountId: b.mapping.accountId }),
    scopeDenied,
  );
  await rejects(
    stage(a, row(a.mapping, '61'), { ...a.mapping, accountId: randomUUID() }),
    scopeDenied,
  );
  await rejects(
    transaction(a, (scope) =>
      audit.stage(scope, () => Promise.resolve(null), row(a.mapping, '61')),
    ),
    scopeDenied,
  );
  assert.ok((await carrierCount()) === before, 'Current scope refusals cannot add a row');
});

scenario('L06 valid same-source semantic changes do not become repeats', async () => {
  await rejectVariations(
    a,
    expected[1],
    [
      { occurred_at: later },
      { operation: 'media_load' },
      { direction: 'inbound' },
      { level: 'warning' },
      { outcome: 'success' },
      { code: 'connector_protocol' },
      { http_status: 200 },
      { dedupe_key: 'e'.repeat(32) },
    ],
    conflict,
  );
  sameRows(await page(a), expected.slice(0, 50));
});

scenario('L07 source provenance conflicts across tenant or account remaps', async () => {
  const before = await carrierCount();
  await rejects(stage(b, row(b.mapping, max)), conflict);
  await rejects(stage(a, expected[1], { ...a.mapping, accountId: a.otherAccountId }), conflict);
  await rejects(
    stage(a, row(a.mapping, max, { account_id: randomUUID() }), {
      ...a.mapping,
      sourceAccountId: b.mapping.sourceAccountId,
    }),
    scopeDenied,
  );
  assert.ok((await carrierCount()) === before, 'Provenance remaps cannot add a row');
});

scenario('L08 dedupe is nullable and exact per source account and database lineage', async () => {
  await rejects(stage(a, row(a.mapping, '80', { dedupe_key: digest })), conflict);
  assert.ok((await stage(b, row(b.mapping, '80', { dedupe_key: digest }))) === 'staged');
  sameRows(await page(b), [row(b.mapping, '80', { dedupe_key: digest })]);
  assert.ok(
    (await stage(a, expected[1], { ...a.mapping, sourceDatabaseId: randomUUID() })) === 'staged',
  );
  sameRows(await page(a), expected.slice(0, 50));
});

scenario('L09 rollback permits safe retry', async () => {
  const entry = row(a.mapping, '81');
  const before = await carrierCount();
  const rollback = new Error('Intentional rollback');
  await assert.rejects(
    transaction(a, async (scope, resolve) => {
      assert.ok((await audit.stage(scope, resolve, entry)) === 'staged');
      throw rollback;
    }),
    (error) => error === rollback,
  );
  assert.ok((await carrierCount()) === before, 'Rollback must leave no staged row');
  assert.ok((await stage(a, entry)) === 'staged');
  assert.ok((await stage(a, entry)) === 'exact_repeat');
});

scenario('L10 concurrent exact repeats and conflicts', async () => {
  const before = await carrierCount();
  const entry = row(a.mapping, '82');
  const repeats = await Promise.all([stage(a, entry), stage(a, entry)]);
  assert.ok(
    repeats.includes('staged') && repeats.includes('exact_repeat'),
    'Concurrent exact results',
  );
  const disagreement = row(a.mapping, '83');
  const results = await Promise.allSettled([
    stage(a, disagreement),
    stage(a, { ...disagreement, code: 'event_schema' }),
  ]);
  assert.ok(
    results.filter((result) => result.status === 'fulfilled' && result.value === 'staged')
      .length === 1,
  );
  assert.ok(
    results.filter((result) => result.status === 'rejected' && result.reason.code === conflict)
      .length === 1,
  );
  assert.ok(
    (await carrierCount()) === before + 2,
    'Exactly one persisted row per concurrent source key',
  );
});

scenario('L11 refuses incomplete, unsafe and malformed rows', async () => {
  const before = await carrierCount();
  const original = row(a.mapping, '84');
  await rejectVariations(
    a,
    original,
    [
      { id: Number.MAX_SAFE_INTEGER },
      { id: privateCanary },
      { id: '00' },
      { id: '9223372036854775808' },
      { id: '-9223372036854775809' },
      { occurred_at: '2026-02-29T04:05:06.123456Z' },
      { occurred_at: 'infinity' },
      { occurred_at: '2026-03-01T04:05:06.123Z' },
      { operation: 'account_stop' },
      { direction: 'upstream' },
      { level: 'all' },
      { outcome: 'unknown' },
      { code: privateCanary },
      { http_status: 600 },
      { http_status: undefined },
      { dedupe_key: privateCanary },
      { payload: privateCanary },
      { raw_error: privateCanary },
      { secret: privateCanary },
      { token_hash: 'c'.repeat(64) },
      { expires_at: time },
    ],
    invalid,
  );
  assert.ok((await carrierCount()) === before, 'Invalid rows cannot add a row');
});

scenario('L12 runtime PostgreSQL grants, forced RLS, and tenant isolation', async () => {
  const security = await runtime.query(`
    SELECT current_user = 'mb4_runtime' AND NOT r.rolsuper AND NOT r.rolbypassrls
      AND c.relrowsecurity AND c.relforcerowsecurity
      AND has_table_privilege(c.oid, 'SELECT') AND has_table_privilege(c.oid, 'INSERT')
      AND NOT has_table_privilege(c.oid, 'UPDATE') AND NOT has_table_privilege(c.oid, 'DELETE')
      AND NOT has_table_privilege(c.oid, 'TRUNCATE') AND NOT has_table_privilege(c.oid, 'TRIGGER')
      AND NOT has_table_privilege(c.oid, 'REFERENCES') AS valid
    FROM pg_class c JOIN pg_roles r ON r.rolname = current_user
    WHERE c.oid = 'audit.legacy_account_logs'::regclass
  `);
  assert.ok(security.rows[0]?.valid === true, 'Runtime role and SQL policies');
  const count = async (tenantId) =>
    (
      await runtime.query(
        'SELECT count(*)::int AS count FROM audit.legacy_account_logs WHERE tenant_id=$1',
        [tenantId],
      )
    ).rows[0].count;
  assert.ok((await count(a.mapping.tenantId)) === 0, 'Unscoped runtime cannot read');
  await runtime.query("SELECT set_config('messagebox.tenant_id', $1, false)", [b.mapping.tenantId]);
  assert.ok((await count(b.mapping.tenantId)) === 1, 'B is visible in B scope');
  assert.ok((await count(a.mapping.tenantId)) === 0, 'A is invisible in B scope');
  await assert.rejects(
    runtime.query(
      `INSERT INTO audit.legacy_account_logs
       (tenant_id, account_id, source_database_id, source_log_id, source_company_id, source_account_id,
        occurred_at, level, operation, direction, outcome)
      VALUES ($1,$2,$3,90,$4,$5,$6,'info','account_state','system','info')`,
      [
        a.mapping.tenantId,
        a.mapping.accountId,
        sourceDatabaseId,
        a.mapping.sourceCompanyId,
        a.mapping.sourceAccountId,
        time,
      ],
    ),
    (error) => error.code === '42501',
  );
});

scenario('L13 only a fresh authorized V4 log request succeeds', async () => {
  const oldToken = 'c'.repeat(64);
  await rejects(
    transaction(a, (scope, resolve) => audit.readPage(scope, resolve, oldToken)),
    invalid,
  );
  const url = address + '/api/v1/provider-accounts/' + a.mapping.accountId + '/logs';
  const options = { headers: { cookie: 'mb_session=' + a.credential } };
  const old = await fetch(url + '?cursor=' + oldToken, options);
  assert.ok(old.status === 400, 'Public V4 rejects the V3 token format');
  assert.ok((await old.json()).error.code === 'VALIDATION_FAILED');
  const wrapped = await fetch(url + '?cursor=cl1.' + oldToken, options);
  assert.ok(wrapped.status === 409, 'V4 envelope does not activate the V3 token');
  assert.ok((await wrapped.json()).error.code === 'CURSOR_EXPIRED');
  const fresh = await fetch(url, options);
  assert.ok(fresh.status === 200, 'A fresh V4 authorization succeeds');
  const body = await fresh.json();
  assert.ok(body.items.length === 0, 'Historical carrier cannot enter the public runtime journal');
  assert.ok(
    !JSON.stringify(body).includes(privateCanary),
    'Public response has no private evidence',
  );
  assert.ok(
    (await admin.query('SELECT count(*)::int AS count FROM audit.account_logs')).rows[0].count ===
      0,
  );
});
