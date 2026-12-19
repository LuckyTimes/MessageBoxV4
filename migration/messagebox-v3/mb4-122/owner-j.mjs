// Fixture composition from MB4-120. Run inside the exact API image, without starting Nest or workers.
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import { DatabasePool, ScopeRegistry, TenantDatabase } from "./dist/platform/database/transaction.js";
import { TenantAdmissionRegistry } from "./dist/platform/database/tenant-admission.js";
import { PostgresTransactionRunner } from "./dist/platform/database/transaction-runner.adapter.js";
import { PostgresHistoricalOutboxImport } from "./dist/modules/messaging/infrastructure/historical-outbox-import.adapter.js";
import { PostgresHistoryAccounts } from "./dist/modules/connections/infrastructure/history-accounts.adapter.js";

const sha = (bytes) => createHash("sha256").update(bytes).digest("hex");
const fixtureAdmission = readFileSync("/j/d13-admission.json");
const projection = readFileSync("/j/mb4-090-projection.json");
const bindingSha256 = sha(fixtureAdmission);
assert.equal(bindingSha256, "4cd653cf192c228bb02677ffa523d8630613ad95005a2834ce617f2b9bd2ca74");
const manifest = JSON.parse(fixtureAdmission);
assert.equal(sha(projection), manifest.projectionSha256);
assert.equal(sha(readFileSync("/j/v3-snapshot.json")), manifest.sourceSnapshotSha256);
assert.equal(manifest.dispatchAllowed, false);

const runtime = new pg.Pool({
  host: "127.0.0.1",
  port: 5432,
  user: "mb4_runtime",
  password: process.env.J_PASSWORD,
  database: "mb4_synthetic_verify",
  max: 1,
  connectionTimeoutMillis: 3000,
  statement_timeout: 8000,
});
const identities = new WeakMap();
const registry = new TenantAdmissionRegistry();
registry.registerIdentityVerifier({
  resolve(admission) {
    const binding = identities.get(admission);
    assert(binding);
    return binding;
  },
  async revalidate(scope, admission) {
    const binding = identities.get(admission);
    assert.equal(scope.tenantId, binding.tenantId);
    assert.equal(scope.operationId, "historical_outbox_import:" + binding.batchSha256);
  },
});
const scopes = new ScopeRegistry();
const runner = new PostgresTransactionRunner(new DatabasePool(runtime, "mb4_runtime"), scopes, registry);
const database = new TenantDatabase(scopes);
const owner = new PostgresHistoricalOutboxImport(
  runner,
  database,
  new PostgresHistoryAccounts(runner, database),
);

async function applyBatch({ tenantId, cursor, rows, batchSha256, reconciliationSha256 }) {
  const admission = Object.freeze({});
  identities.set(admission, { tenantId, batchSha256, actorId: "mb4-120-synthetic-import" });
  const batch = { cursor, batchSha256, reconciliationSha256, bindingSha256, writerFence: 1, attempt: 1 };
  const request = { tenantId, admission, batch, fixtureAdmission, projection };
  const prior = await owner.readback(request);
  const witness = prior ?? (await owner.apply(request));
  assert.equal(witness.tenantId, tenantId);
  assert.equal(witness.outcome, "committed");
  assert.deepEqual(witness.batch, batch);
  assert.equal(witness.commands.length, rows);
  assert.deepEqual(await owner.readback(request), witness);
  assert.deepEqual(await owner.apply(request), witness);
  for (const command of witness.commands) {
    assert.equal(command.dispatchAllowed, false);
    assert.equal(command.retryAllowed, false);
    assert.equal(command.lookup, command.state === "queued" ? "absent" : "held_missing_dispatch_proof");
  }
  return sha(JSON.stringify(witness));
}

try {
  const receipts = [];
  for (const batch of manifest.batches) receipts.push(await applyBatch(batch));
  process.stdout.write(JSON.stringify(receipts));
} finally {
  await runtime.end();
}
