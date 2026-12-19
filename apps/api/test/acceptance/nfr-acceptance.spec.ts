import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';
import { StructuredLogger } from '#platform/logging/logger';
import { DiagnosticMetrics } from '#platform/logging/metrics';

const root = new URL('../../../../.cache/messagebox-v4/MB4-097/selected/', import.meta.url);
const sha = z.string().regex(/^[0-9a-f]{64}$/u);
const count = z.int().nonnegative();
const ms = z.number().nonnegative();
const admission = z.strictObject({
  sourceId: sha, candidateId: sha, readySha256: sha, manifestSha256: sha,
  runId: z.string().regex(/^[a-z0-9-]{1,64}$/u),
  logicalB: z.literal('9bab11bb8bff11d3566755d838b31f84429745a5672838dad9e88667e512b02a'),
  d10: sha, recovery: sha, cases: sha,
});

function read<T>(name: string, schema: z.ZodType<T>, digest?: string): T {
  let bytes: Buffer;
  try {
    bytes = readFileSync(new URL(name + '.json', root));
  } catch {
    throw new Error('NOT_RUN missing ' + name);
  }
  if (digest && createHash('sha256').update(bytes).digest('hex') !== digest)
    throw new Error('FAIL changed ' + name);
  try {
    return schema.parse(JSON.parse(bytes.toString('utf8')));
  } catch {
    throw new Error('NOT_RUN incomplete or incompatible ' + name);
  }
}

function bind() {
  const pins = read('pins', admission);
  const sourceId = z.literal(pins.sourceId);
  const candidateId = z.literal(pins.candidateId);
  const logicalB = z.literal(pins.logicalB);
  const candidate = read('candidate', z.object({
    sourceId, logicalB, migrations: z.array(z.object({ sha256: sha, createdAt: count })).length(108),
  }), pins.candidateId);
  read('manifest', z.object({
    sourceId, candidateId, logicalB, runId: z.literal(pins.runId), readySha256: z.literal(pins.readySha256),
    d10: z.literal('70cfc484429a0b6fbfe2f12e4eaae1ad0529a0b5d664938b1c2240858b9cbdbb'),
    d07: z.literal('bc90aa5027bba457c072520d9a9faefc810180f5b793f5030c20ab2005020dad'),
    snapshot: z.literal('62026a04fcab84ec587d6144b23f4fb686239f82bc72b8c878300bb832d958c4'),
    fixtures: sha, contracts: sha, dependencies: sha, assets: sha, resources: sha, runners: sha,
  }), pins.manifestSha256);
  const ready = read('ready', z.object({
    sourceId, candidateId, synthetic: z.literal(true), activationAllowed: z.literal(false),
    dispatchAllowed: z.literal(false), smoke: sha, readback: z.object({
      roles: sha, schema: sha, data: sha, ledger: z.array(z.string().regex(/^[0-9a-f]{64}\|[0-9]+$/u)),
    }),
    backup: z.strictObject({ 'empty.pgdump': sha, 'empty-files.tar': sha, 'readback.json': sha }),
    refusals: z.array(z.tuple([z.string(), z.string()])).length(6),
  }), pins.readySha256);
  expect(ready.readback.ledger).toEqual(candidate.migrations.map((m) => m.sha256 + '|' + String(m.createdAt)));
  const refusals = Object.keys(ready.backup).flatMap((name) => [name + ':absent', name + ':altered']);
  expect(ready.refusals.map((pair) => pair.join(':')).sort()).toEqual(refusals.sort());
  const header = {
    sourceId, candidateId, readySha256: z.literal(pins.readySha256),
    manifestSha256: z.literal(pins.manifestSha256), runId: z.literal(pins.runId),
  };
  return { pins, header };
}

let binding: ReturnType<typeof bind>;
beforeAll(() => { binding = bind(); });

function report(key: string, values: object) {
  process.stdout.write(JSON.stringify({ runId: binding.pins.runId, key, ...values }) + '\n');
}

const batch = z.strictObject({
  source: count, emitted: count, successMs: z.array(ms), failedMs: z.array(ms), timeouts: count,
});
const budgets = {
  history: 500, list: 500, metadata: 500, standalone: 2000, full: 2000, dialog: 6000,
  ingest: 1000, open: 3000,
};
type Metric = keyof typeof budgets;

function percentile(values: readonly number[]) {
  return values.toSorted((a, b) => a - b)[Math.ceil(0.95 * values.length) - 1] ?? null;
}

function measure(key: string, metric: Metric, data: z.infer<typeof batch>, minimum: number) {
  const { source, emitted, successMs, failedMs, timeouts } = data;
  const deadline = metric === 'open' ? 10_000 : 5000;
  const timed = ['open', 'history', 'list', 'metadata'].includes(metric);
  expect(timeouts).toBeLessThanOrEqual(timed ? 12 * 900 : 0);
  if (timed) expect(successMs.every((value) => value <= deadline)).toBe(true);
  const failed = failedMs.length + timeouts;
  const n = successMs.length + failed;
  const p95Ms = percentile([...successMs, ...failedMs, ...Array<number>(timeouts).fill(deadline)]);
  const successP95Ms = percentile(successMs);
  report(key + '/' + metric, { source, emitted, n, failed, timeouts, p95Ms, successP95Ms });
  expect([emitted, n]).toEqual([source, source]);
  expect(n).toBeGreaterThanOrEqual(minimum);
  expect(successMs.length).toBeGreaterThan(0);
  expect(successP95Ms).toBeLessThanOrEqual(budgets[metric]);
  expect(p95Ms).toBeLessThanOrEqual(budgets[metric]);
  return { n, failed };
}

const phase = z.strictObject({
  history: batch, list: batch, metadata: batch, standalone: batch, full: batch, dialog: batch,
  otherReads: count, otherFailed: count, trace: sha,
});
const queue = z.strictObject({
  before: count, samples: z.array(z.tuple([count, ms, z.boolean()])).length(301),
  lostCommands: count, lostEvents: count, duplicateEffects: count,
});
const tenant = z.strictObject({ baseline: phase, ingest: batch, recovery: queue });
const load = z.strictObject({
  A: tenant, B: tenant, fair: phase,
  overload: z.strictObject({
    reads: z.literal(4908), sends: z.literal(240), ingress: z.literal(960),
    accepted: count, rate429: count, busy503: count, other: count, trace: sha,
  }),
  phases: z.tuple([z.literal(300), z.literal(900), z.literal(60), z.literal(300)]),
  clockErrorMs: ms.max(10), providerSpans: sha,
});
const engines = ['chromium', 'firefox', 'webkit'] as const;
const runs = engines.flatMap((engine) => [1, 2, 3].map((run) => engine + '-' + String(run)));
const tenants = ['A', 'B'] as const;
const surfaces = ['standalone', 'full', 'dialog'] as const;
const opens = engines.flatMap((engine) => tenants.flatMap((tenantId) => surfaces.flatMap((surface) =>
  ['cold', 'warm'].map((kind) => [engine, tenantId, surface, kind].join('/')),
)));

function checkPhase(key: string, data: z.infer<typeof phase>, seconds: 900 | 60) {
  const minimum = seconds === 900 ? 1000 : 100;
  const reads = (['history', 'list', 'metadata'] as const).map((metric) =>
    measure(key, metric, data[metric], minimum),
  );
  expect(reads.map((row) => row.n)).toEqual([12 * seconds, 6 * seconds, 2 * seconds]);
  expect(data.otherReads).toBe(seconds * 1.8);
  expect(data.otherFailed).toBeLessThanOrEqual(data.otherReads);
  const n = reads.reduce((sum, row) => sum + row.n, data.otherReads);
  const failed = reads.reduce((sum, row) => sum + row.failed, data.otherFailed);
  report(key + '/reads', { n, failed, failureRate: failed / n });
  expect(failed * 1000).toBeLessThanOrEqual(n);
  for (const surface of surfaces) {
    expect(measure(key, surface, data[surface], minimum).failed).toBe(0);
  }
}

function checkRecovery(key: string, data: z.infer<typeof queue>) {
  const seconds = data.samples.findIndex(([depth, ageMs, fresh]) =>
    depth <= data.before && ageMs <= 5000 && fresh,
  );
  report(key, { seconds: seconds < 0 ? null : seconds, samples: data.samples.length });
  expect(seconds).toBeGreaterThanOrEqual(0);
  expect(seconds).toBeLessThanOrEqual(120);
  expect([data.lostCommands, data.lostEvents, data.duplicateEffects]).toEqual([0, 0, 0]);
}

function measurements() {
  return read('d10', z.strictObject({
    ...binding.header, seed: z.literal('MB4-D10-1'), profile: z.literal('DEV-D10-1'),
    runs: z.record(z.string(), load), opens: z.record(z.string(), batch),
  }), binding.pins.d10);
}

function required<T>(values: Record<string, T>, key: string): T {
  const entry = values[key];
  if (entry === undefined) throw new Error('NOT_RUN missing ' + key);
  return entry;
}

describe('DEV-D10-1', () => {
  let d10: ReturnType<typeof measurements>;
  beforeAll(() => { d10 = measurements(); });
  it('NFR-01 selects every fresh run and cold/warm batch exactly once', () => {
    expect(Object.keys(d10.runs).sort()).toEqual([...runs].sort());
    expect(Object.keys(d10.opens).sort()).toEqual([...opens].sort());
  });

  it.each(opens)('NFR-01 measures opening %s', (key) => {
    const result = measure(key, 'open', required(d10.opens, key), 100);
    expect(result).toEqual({ n: 100, failed: 0 });
  });

  function checkRun(key: string) {
    const run = required(d10.runs, key);
    checkPhase(key + '/B/burst', run.fair, 60);
    report(key + '/A/burst', run.overload);
    const { reads, sends, ingress, accepted, rate429, busy503, other } = run.overload;
    expect(accepted + rate429 + busy503 + other).toBe(reads + sends + ingress);
    expect(rate429).toBeGreaterThan(0);
    for (const id of tenants) {
      const data = run[id];
      const label = key + '/' + id;
      checkPhase(label + '/baseline', data.baseline, 900);
      expect(measure(label, 'ingest', data.ingest, 1000)).toEqual({ n: 3600, failed: 0 });
      checkRecovery(label + '/queue', data.recovery);
    }
  }
  it.each(runs)('NFR-01/02/03 checks baseline, B fairness and recovery for %s', checkRun);
});

const checkpoint = z.strictObject({
  candidateId: sha, status: z.enum(['PASS', 'FAIL', 'SKIP', 'NOT_RUN', 'INTERRUPTED', 'BLOCKED']),
  projectionSha256: sha, ledgerSha256: sha,
});
const reconciliation = z.strictObject({
  lastGuaranteedMs: ms, expected: count, matched: count, explained: count, quarantined: count,
  gaps: count, gapBytes: count, unexpected: count, evidence: sha,
});
const domains = z.enum(['business', 'acl', 'history', 'media', 'inbound']);
const timeline = z.strictObject({
  fault: ms, detected: ms, contained: ms, restored: ms, reconciled: ms, activated: ms,
  read: ms, write: ms, provider: ms, acl: ms, F1: ms, F7: ms,
});
function durations(t: z.infer<typeof timeline>) {
  const stages = [t.fault, t.detected, t.contained, t.restored, t.reconciled, t.activated];
  const probes = [t.read, t.write, t.provider, t.acl];
  expect(stages).toEqual([...stages].sort((a, b) => a - b));
  expect(Math.min(...probes)).toBeGreaterThanOrEqual(t.activated);
  expect(t.F7).toBeGreaterThanOrEqual(t.F1);
  return {
    detectionMs: t.detected - t.fault, containmentMs: t.contained - t.detected,
    restoreMs: t.restored - t.contained, reconciliationMs: t.reconciled - t.restored,
    activationMs: t.activated - t.reconciled, plannedDowntimeSeconds: (t.F7 - t.F1) / 1000,
    rtoSeconds: (Math.max(...probes) - t.detected) / 1000,
  };
}

function checkRestore() {
  const proof = read('recovery', z.strictObject({
    ...binding.header, logicalB: z.literal(binding.pins.logicalB), timeline,
    copies: z.tuple([checkpoint, checkpoint]), copyReceipts: z.tuple([sha, sha]),
    S0: checkpoint, S1: checkpoint, recovered: checkpoint,
    reconciliation: z.record(domains, reconciliation), receivedUncommitted: count,
    receivedUncommittedBytes: count, duplicateSends: count, lostConfirmed: count,
    unknownAgeMs: z.array(ms), ackBeforeCommit: count, revivedAccess: count, revivedDeletes: count,
  }), binding.pins.recovery);
  const { S0, S1, recovered, copies, timeline: t } = proof;
  for (const point of [...copies, S0, S1, recovered]) {
    expect(point.candidateId).toBe(binding.pins.candidateId);
    if (point.status !== 'PASS') throw new Error(point.status + ' checkpoint');
  }
  expect(proof.copyReceipts[0]).not.toBe(proof.copyReceipts[1]);
  expect(copies).toEqual([S0, S0]);
  expect(S1.projectionSha256).not.toBe(S0.projectionSha256);
  report('D07', { ...durations(t), receivedUncommitted: proof.receivedUncommitted,
    duplicateSends: proof.duplicateSends, lostConfirmed: proof.lostConfirmed, earlyAck: proof.ackBeforeCommit,
    revivedAccess: proof.revivedAccess, revivedDeletes: proof.revivedDeletes,
    receivedUncommittedBytes: proof.receivedUncommittedBytes, unknown: proof.unknownAgeMs.length,
    unknownAgeMs: proof.unknownAgeMs, releaseBudgets: 'pending_release' });
  expect.soft(recovered).toEqual(S1);
  for (const [domain, row] of Object.entries(proof.reconciliation)) {
    expect(row.lastGuaranteedMs).toBeLessThanOrEqual(t.fault);
    report('RPO/' + domain, { ...row, seconds: (t.fault - row.lastGuaranteedMs) / 1000 });
    expect.soft(row.expected).toBeGreaterThan(0);
    expect.soft(row.matched + row.explained + row.quarantined + row.gaps).toBe(row.expected);
    expect.soft([row.gaps, row.gapBytes, row.unexpected, row.quarantined]).toEqual([0, 0, 0, 0]);
  }
  expect([proof.duplicateSends, proof.lostConfirmed, proof.ackBeforeCommit,
    proof.revivedAccess, proof.revivedDeletes]).toEqual([0, 0, 0, 0, 0]);
  if (proof.unknownAgeMs.length) throw new Error('BLOCKED unresolved provider outcomes');
}
it('NFR-08/09 measures recovery of both B copies and post-write state', checkRestore);

const checks = {
  'NFR-01': ['resources', 'schedule', 'provider', 'paint', 'cold-db'],
  'NFR-02': ['buckets', 'slots', 'pending', 'ingress', 'disk', 'media', 'scope', 'retry'],
  'NFR-03': ['persist', 'claim', 'accept', 'restart', 'commit-ack', 'unknown', 'outage'],
  'NFR-04': ['provider', 'queue', 'disk', 'db', 'worker'],
  'NFR-05': ['broker', 'proxy', 'reauth', 'cursor', 'privacy', 'manual'],
  'NFR-06': ['poll', 'stale', 'watchdog', 'expiry', '401', '403', 'late'],
  'NFR-07': ['user', 'mapping', 'integration', 'workspace'].flatMap((denial) =>
    surfaces.flatMap((surface) => ['history', 'download', 'range', 'recording', 'call']
      .map((work) => [denial, surface, work].join('/')))),
  'NFR-08': ['upgrade', 'smoke', 'backup', 'corrupt', 'missing', 'resume', 'readback'],
  'NFR-09': ['fence', 'delta', 's0-only', 'tombstones', 'revoked', 'v4-only', 'by-key'],
  'NFR-10': ['send', 'revoke', 'migration', 'canaries', 'manifest'],
};
const outcome = z.strictObject({
  expected: z.int().positive(), selected: count, executed: count, passed: count, failed: count,
  skipped: count, blocked: count, unsafe: count, evidence: sha,
});
function checkCases(id: string, names: readonly string[]) {
  const data = read('cases', z.strictObject({
    ...binding.header, results: z.record(z.string(), outcome),
    safety: z.strictObject({
      aclLeaks: count, lostAccepted: count, duplicateEffects: count, earlyAck: count,
      restoredDeletes: count, secretHits: count, staleWrites: count, lateExposure: count,
    }),
    freshness: z.strictObject({ pollMs: ms, maxMaskMs: ms, denialsAfterPaint: count }),
  }), binding.pins.cases);
  const keys = Object.entries(checks).flatMap(([group, list]) => list.map((name) => group + '/' + name));
  expect(Object.keys(data.results).sort()).toEqual(keys.sort());
  expect(Object.values(data.safety).every((n) => n === 0)).toBe(true);
  if (id === 'NFR-06') {
    expect(data.freshness).toMatchObject({ pollMs: 5000, denialsAfterPaint: 0 });
    expect(data.freshness.maxMaskMs).toBeLessThanOrEqual(20_000);
  }
  for (const name of names) {
    const key = id + '/' + name;
    const row = required(data.results, key);
    report(key, row);
    expect.soft([row.selected, row.executed, row.passed]).toEqual(Array<number>(3).fill(row.expected));
    expect.soft([row.failed, row.skipped, row.blocked, row.unsafe]).toEqual([0, 0, 0, 0]);
  }
}
it.each(Object.entries(checks))('%s requires complete independent observations', checkCases);

it.each(['send', 'revoke', 'migration'])('NFR-10 redacts %s diagnostics', (operation) => {
  const entries: unknown[] = [];
  const logger = new StructuredLogger({ write: (row) => entries.push(row) }, new DiagnosticMetrics());
  const correlationId = '12070000-0000-4000-8000-000000000001';
  const safe = { operation, surface: 'worker', outcome: 'failed', reason: 'dependency_unavailable' };
  const privateFields = { token: 'TEST_ONLY_TOKEN', body: 'TEST_ONLY_BODY' };
  expect(logger.write({ correlationId, ...privateFields }, { ...safe, ...privateFields })).toBe('written');
  expect(entries).toEqual([{ correlationId, ...safe }]);
});
