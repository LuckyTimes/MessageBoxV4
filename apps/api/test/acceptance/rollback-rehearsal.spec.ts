import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { beforeAll, expect, it } from 'vitest';
import { z } from 'zod';
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const cache = '.cache/messagebox-v4/';
const migration = cache + 'MB4-093/selected/';
const selected = cache + 'MB4-094/selected/';
const logicalB = '9bab11bb8bff11d3566755d838b31f84429745a5672838dad9e88667e512b02a';
const snapshot = '62026a04fcab84ec587d6144b23f4fb686239f82bc72b8c878300bb832d958c4';
const priorSpec = '7d3898a744167d394a6bae3edc360fffc15d4c2387113fab66754c385f4e7186';
const sha = z.string().regex(/^(?!0{64}$)[a-f0-9]{64}$/u);
const count = z.int().nonnegative();
const ms = z.number().nonnegative();
const zero = z.literal(0);
const hashes = z.record(z.string(), sha);
const closed = { activationAllowed: z.literal(false), dispatchAllowed: z.literal(false) };
const table = z.strictObject({ count, sha256: sha });
const target = z.record(z.string(), table);
const streams = z.array(z.record(z.string(), z.unknown())).length(5);
const job = z.strictObject({ job: z.string().regex(/^job-[a-z0-9-]{1,32}$/u), sha256: sha });
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function bytes(name: string, pin?: string) {
  const path = resolve(root, name);
  if (!path.startsWith(resolve(root) + sep) || realpathSync(path) !== path || !statSync(path).isFile())
    throw new Error('Unbound rehearsal artifact');
  const buffer = readFileSync(path);
  if (pin && createHash('sha256').update(buffer).digest('hex') !== pin) throw new Error('Artifact drift: ' + name);
  return buffer;
}
function read<T>(name: string, schema: z.ZodType<T>, pin?: string): T {
  const input = bytes(name, pin);
  try {
    return schema.parse(JSON.parse(input.toString('utf8')));
  } catch {
    throw new Error('Incompatible rehearsal evidence: ' + name);
  }
}
function baseline(ref: z.infer<typeof job>) {
  const dir = cache + 'MB4-122/' + ref.job + '/';
  const receipt = read(dir + 'readback.json', z.object({
    task: z.literal('MB4-122'), job: z.literal(ref.job), syntheticOnly: z.literal(true), ...closed,
    state: z.literal('READBACK_COMPLETE'), cursor: z.literal(6), repeatWrites: zero, dump: sha,
    ackAllowed: z.literal(false), cleanupAllowed: z.literal(false), resumedFrom: sha.optional(),
    binding: z.object({ sourceId: sha, run: z.string(), candidateId: sha, readySha256: sha, indexSha256: sha,
      manifest: z.literal(snapshot), logicalB: z.literal(logicalB), physical: sha, importer: hashes,
      boundary: z.literal('synthetic-mb4-121-b-0107-1') }),
    target, j: z.object({ sha256: sha }), storage: z.object({ sha256: sha, streams, closed: z.record(z.string(), z.unknown()) }),
  }), ref.sha256);
  bytes(dir + 'post-import.pgdump', receipt.dump);
  expect(Object.keys(receipt.target)).toHaveLength(83);
  return receipt;
}
function admission() {
  const pins = read(selected + 'pins.json', z.strictObject({
    migrationPins: sha, migrationRun: z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/u),
    migrationSummary: sha, manifestSha256: sha, observations: sha, matrix: sha,
  }));
  const p = read(migration + 'pins.json', z.object({
    run: z.string().regex(/^rehearsal-[a-z0-9-]{1,30}$/u), sourceId: sha, indexSha256: sha, candidateId: sha,
    readySha256: sha, clean: job, resumed: job, pausedSha256: sha, observationsSha256: sha,
    matrixSha256: z.literal('fa909e6e4b9e92e81f492e1c51fb74a5d5fc676eb365955fe60b98fcd18a30da'),
  }), pins.migrationPins);
  const spec = 'apps/api/test/acceptance/migration-rehearsal.spec.ts';
  const passed = z.literal(42);
  read(cache + 'MB4-093/' + pins.migrationRun + '/summary.json', z.object({
    taskId: z.literal('MB4-093'), runId: z.literal(pins.migrationRun), seed: z.literal('MB4-D10-1'),
    file: z.literal(spec), specSha256: z.literal(priorSpec), aggregateGatePassed: z.literal(true),
    status: z.literal('PASS'), selectedCases: passed, executedCases: passed, passedCases: passed,
    skippedCases: zero, failedCases: zero, rawChildExitCode: zero, signal: z.null(),
  }), pins.migrationSummary);
  const copyReceipts = [p.clean.sha256, p.resumed.sha256] as const;
  expect(p.clean.job).not.toBe(p.resumed.job);
  expect(p.clean.sha256).not.toBe(p.resumed.sha256);
  const observations = read(migration + 'observations.json', z.object({
    candidateId: z.literal(p.candidateId), readySha256: z.literal(p.readySha256), receipts: z.array(sha).length(3),
    tenants: z.record(z.enum(['A', 'B']), z.record(z.enum(domains), z.object({ clean: sha, checked: z.int().positive() }))),
  }), p.observationsSha256);
  expect(observations.receipts.slice(0, 2)).toEqual(copyReceipts);
  const clean = baseline(p.clean);
  const resumed = baseline(p.resumed);
  expect(clean.resumedFrom).toBeUndefined();
  expect(resumed.resumedFrom).toBe(p.pausedSha256);
  expect([resumed.binding, resumed.target, resumed.storage, resumed.j]).toEqual([clean.binding, clean.target, clean.storage, clean.j]);
  const { sourceId, candidateId, readySha256, run, indexSha256 } = p;
  expect(clean.binding).toMatchObject({ sourceId, candidateId, readySha256, run, indexSha256 });
  return { pins, p, clean, resumed, copyReceipts, tenants: observations.tenants, header: { sourceId, candidateId, readySha256, runId: run, logicalB, manifestSha256: pins.manifestSha256 } };
}
const domains = ['business', 'acl', 'history', 'media', 'inbound'] as const;
const faults = ['s0-only', 'missing-store', 'bad-hash', 'mapping', 'missing-media', 'corrupt-media',
  'lost-fence', 'restart', 'stale-completion', 'unknown-key', 'reverse-C', 'partial-restore', 'concurrent-resume'] as const;
const controls = ['fence', 'send', 'inbound', 'late', 'media', 'access', 'containment', 'resume', 'release'] as const;
const timeline = z.strictObject({ fault: ms, detected: ms, contained: ms, restored: ms, reconciled: ms,
  activated: ms, read: ms, write: ms, provider: ms, acl: ms, F1: ms, F7: ms });
const stores = z.strictObject({ journal: sha, quarantine: sha, storage: sha, streams, target });
const metrics = z.strictObject({ receivedUncommitted: count, receivedUncommittedBytes: count,
  duplicateSends: zero, lostConfirmed: zero, unknownAgeMs: z.array(ms).length(0),
  ackBeforeCommit: zero, revivedAccess: zero, revivedDeletes: zero });
const vector = z.record(z.string(), z.array(z.union([z.string().max(80), count, z.boolean()])).nonempty());
function load() {
  const input = admission();
  const { pins, header, copyReceipts, clean } = input;
  const matrix = read('docs/acceptance/rollback-rehearsal-evidence.json', z.object({
    vectors: z.record(z.enum(controls), vector), kinds: z.record(z.enum(domains), z.array(z.string()).nonempty()),
  }), pins.matrix);
  const observed = read(selected + 'observations.json', z.strictObject({
    binding: hashes, branch: z.literal('containment-forward'), network: z.literal('none'), ...closed,
    operator: sha, custodian: sha, plan: sha, startUtc: z.iso.datetime(), endUtc: z.iso.datetime(),
    S0: stores, S1: stores, recovered: stores, repeat: stores, timeline, metrics,
    domains: z.record(z.enum(domains), sha), controls: z.record(z.enum(controls), sha),
    faults: z.record(z.enum(faults), sha), observer: sha,
  }), pins.observations);
  const binding = { candidate: header.candidateId, manifest: header.manifestSha256, clean: copyReceipts[0],
    resumed: copyReceipts[1], migration: pins.migrationSummary, matrix: pins.matrix };
  expect(observed.binding).toEqual(binding);
  expect(observed.S0).toEqual({ target: clean.target, storage: clean.storage.sha256, journal: clean.j.sha256,
    streams: clean.storage.streams, quarantine: digest(clean.storage.closed) });
  return { ...input, matrix, observed, binding, verified: new Set<string>() };
}
let run: ReturnType<typeof load>;
beforeAll(() => { run = load(); });

function trace<T>(id: string, pin: string, payload: z.ZodType<T>) {
  const entry = read(selected + 'traces/' + pin + '.json', z.strictObject({
    id: z.literal(id), binding: hashes, S1: sha, recovered: sha, payload: z.unknown(),
  }), pin);
  expect(entry.binding).toEqual(run.binding);
  expect([entry.S1, entry.recovered]).toEqual([digest(run.observed.S1), digest(run.observed.recovered)]);
  const data = payload.safeParse(entry.payload);
  if (!data.success) throw new Error('Invalid trace for ' + id);
  return data.data;
}
function candidate() {
  const { header, p, clean } = run;
  const { sourceId, candidateId, readySha256, logicalB, manifestSha256, runId } = header;
  const base = cache + 'MB4-121/' + p.run + '/mb4-121/';
  const inputs = cache + 'MB4-121/inputs-' + sourceId + '/';
  const locked = read(inputs + 'source.json', z.object({ source: hashes }), sourceId);
  bytes(inputs + 'index.json', p.indexSha256);
  bytes(inputs + 'B/manifest.json', snapshot);
  bytes('docs/acceptance/migration-rehearsal-evidence.json', p.matrixSha256);
  const spec = 'apps/api/test/acceptance/rollback-rehearsal.spec.ts';
  bytes(spec, sha.parse(locked.source[spec]));
  const previous = 'apps/api/test/acceptance/migration-rehearsal.spec.ts';
  expect(locked.source[previous]).toBe(priorSpec);
  bytes(previous, priorSpec);
  const kit = 'migration/messagebox-v3/mb4-122/';
  const list = bytes(cache + 'MB4-098/b0107/files.sha256', '1880e32362e9d36b1577474df47284042fc24fc59955f98a65c2481a976066a5');
  const entries = list.toString('utf8').trim().split('\n').map((line) => [line.slice(64 + ('  prog/' + kit).length), line.slice(0, 64)] as const);
  expect(clean.binding.importer).toEqual(Object.fromEntries(entries));
  for (const [file, hash] of entries) {
    expect(locked.source[kit + file]).toBe(hash);
    bytes(kit + file, hash);
  }
  const bundle = read(base + 'candidate.json', z.object({
    sourceId: z.literal(sourceId), logicalB: z.literal(logicalB), B: hashes,
    migrations: z.array(z.object({ sha256: sha, createdAt: count })).length(108),
  }), candidateId);
  expect(digest(bundle.B)).toBe(clean.binding.physical);
  const ready = read(base + 'ready.json', z.object({
    sourceId: z.literal(sourceId), candidateId: z.literal(candidateId), synthetic: z.literal(true), ...closed,
    smoke: sha, readback: z.object({ ledger: z.array(z.string()) }),
  }), readySha256);
  expect(ready.readback.ledger).toEqual(bundle.migrations.map((m) => m.sha256 + '|' + String(m.createdAt)));
  const smoke = read(base + '../smoke.json', z.object({ http: z.array(z.object({ http: count })) }), ready.smoke);
  expect(smoke.http.map((r) => r.http)).toEqual(run.matrix.vectors.release['baselineHttp']);
  read(selected + 'manifest.json', z.object({
    sourceId: z.literal(sourceId), candidateId: z.literal(candidateId), logicalB: z.literal(logicalB),
    readySha256: z.literal(readySha256), runId: z.literal(runId), snapshot: z.literal(snapshot),
    d07: z.literal('bc90aa5027bba457c072520d9a9faefc810180f5b793f5030c20ab2005020dad'),
    d10: z.literal('70cfc484429a0b6fbfe2f12e4eaae1ad0529a0b5d664938b1c2240858b9cbdbb'),
    contracts: sha, dependencies: sha, assets: sha, fixtures: sha, resources: sha, runners: sha,
  }), manifestSha256);
  run.verified.add('candidate');
}
it('R01 binds both imported copies and the exact 0107 release', candidate);
it('R02 preserves new writes across interrupted recovery and a second resume', () => {
  const { S0, S1, recovered, repeat } = run.observed;
  expect(Object.keys(S1.target).sort()).toEqual(Object.keys(S0.target).sort());
  const additions = ['workspaces.workspaces', 'identity.users', 'identity.memberships', 'media.attachments',
    'messaging.messages', 'messaging.dialog_commands', 'messaging.inbound_inbox', 'messaging.dialog_purge_tombstones',
    'messaging.outgoing_outbox', 'messaging.send_attempts'];
  for (const name of additions) {
    const before = table.parse(S0.target[name]);
    const after = table.parse(S1.target[name]);
    expect(after.count).toBeGreaterThan(before.count);
    expect(after.sha256).not.toBe(before.sha256);
  }
  expect(S1.storage).not.toBe(S0.storage);
  expect(S1.journal).not.toBe(S0.journal);
  expect(S1.streams).toEqual(S0.streams);
  expect(S1.quarantine).toBe(S0.quarantine);
  expect(recovered).toEqual(S1);
  expect(repeat).toEqual(S1);
  expect([point(recovered), point(repeat)]).toEqual([point(S1), point(S1)]);
  run.verified.add('stores');
});
const key = z.string().regex(/^[ABC]\/[-a-z]+\/[a-f0-9]{64}$/u);
const facts = z.record(key, sha);
const rows = z.strictObject({
  S0: facts, S1: facts, recovered: facts, repeat: facts,
  changes: z.array(z.strictObject({ key, before: sha.nullable(), after: sha, at: ms, bytes: count })).nonempty(),
});
function reconcile(domain: (typeof domains)[number]) {
  const evidence = run.observed.domains[domain];
  const row = trace(domain, evidence, rows);
  const keys = row.changes.map((item) => item.key);
  expect(new Set(keys).size).toBe(keys.length);
  const kinds = new Set(keys.map((name) => name.slice(0, name.lastIndexOf('/'))));
  expect(kinds).toEqual(new Set(run.matrix.kinds[domain]));
  const expected: Record<string, string> = { ...row.S0 };
  for (const tenant of ['A', 'B'] as const) {
    const values = Object.keys(row.S0).filter((k) => k.startsWith(tenant + '/')).sort().map((k) => row.S0[k]);
    expect({ clean: digest(values), checked: values.length }).toEqual(run.tenants[tenant][domain]);
  }
  expect(Object.keys(expected).some((name) => name.startsWith('C/'))).toBe(false);
  for (const change of row.changes) {
    expect(expected[change.key] ?? null).toBe(change.before);
    expect(change.before).not.toBe(change.after);
    if (change.key.startsWith('C/')) expect(change.before).toBeNull();
    if (change.key.includes('/file/')) expect(change.bytes).toBeGreaterThan(0);
    expect(change.at).toBeLessThanOrEqual(run.observed.timeline.fault);
    expected[change.key] = change.after;
  }
  expect(row.S1).toEqual(expected);
  const ids = Object.keys(expected);
  const gaps = ids.filter((id) => row.recovered[id] !== expected[id]);
  const gapBytes = row.changes.filter((c) => gaps.includes(c.key)).reduce((n, c) => n + c.bytes, 0);
  const unexpected = Object.keys(row.recovered).filter((id) => !Object.hasOwn(expected, id));
  expect({ gaps, gapBytes, unexpected }).toEqual({ gaps: [], gapBytes: 0, unexpected: [] });
  expect(row.repeat).toEqual(expected);
  run.verified.add('domain-' + domain);
  return { evidence, lastGuaranteedMs: Math.max(...row.changes.map((c) => c.at)), expected: ids.length,
    matched: ids.length - gaps.length, explained: 0, quarantined: 0, gaps: gaps.length, gapBytes, unexpected: unexpected.length };
}
it.each(domains)('R03 reconciles each committed %s identity and its relations', (domain) => { reconcile(domain); });
it.each(faults)('R04 refuses %s before activation and retains S1', (fault) => {
  const refusal = trace(fault, run.observed.faults[fault], z.strictObject({
    fault: z.literal(fault), exit: z.int().positive(), before: sha, after: sha, retained: sha,
    writes: zero, sends: zero, ackAdvances: zero, activeOwners: zero, ...closed,
  }));
  expect(refusal.before).toBe(refusal.after);
  if (fault === 's0-only') expect(refusal.before).toBe(refusal.retained);
  expect(refusal.retained).toBe(digest(run.observed.S1));
  run.verified.add(fault);
});
it.each(controls)('R05 checks the ordered %s observations', (name) => {
  const seen = trace(name, run.observed.controls[name], vector);
  expect(isDeepStrictEqual(seen, run.matrix.vectors[name])).toBe(true);
  run.verified.add(name);
});
function observer() {
  const ledger = z.strictObject({ tenant: sha, account: sha, actor: sha, command: sha, request: sha,
    response: sha, providerKey: sha, attempt: sha, claimedAt: ms, connector: sha });
  const result = trace('observer', run.observed.observer, z.strictObject({
    controlDetected: z.literal(true), externalRequests: zero, nativeAcks: zero, logouts: zero, secretHits: zero,
    claimed: ledger, recovered: ledger, attempts: z.array(sha), lookups: z.array(sha), accepted: sha, resolved: sha,
    inbound: z.array(z.strictObject({ event: sha, bytes: z.int().positive() })),
    epoch: ms, firstWrite: ms, acceptedAt: ms, fenced: ms, lookupAt: ms, committed: ms, ackAt: ms,
  }));
  expect(result.recovered).toEqual(result.claimed);
  expect(result.attempts).toEqual([result.claimed.providerKey]);
  expect(result.lookups).toEqual(result.attempts);
  expect(result.resolved).toBe(result.accepted);
  const { timeline: t, metrics, startUtc, endUtc } = run.observed;
  expect(result.inbound).toHaveLength(metrics.receivedUncommitted);
  expect(result.inbound.reduce((n, event) => n + event.bytes, 0)).toBe(metrics.receivedUncommittedBytes);
  expect(Date.parse(endUtc)).toBeGreaterThan(Date.parse(startUtc));
  expect(result.epoch).toBeLessThan(result.firstWrite);
  expect(result.committed).toBeLessThanOrEqual(t.fault);
  expect(result.epoch).toBeLessThan(result.committed);
  expect(result.committed).toBeLessThan(result.ackAt);
  expect(result.ackAt).toBeGreaterThanOrEqual(t.activated);
  expect(t.fault).toBeLessThan(t.activated);
  const times = [result.firstWrite, result.claimed.claimedAt, result.acceptedAt, t.fault, t.detected,
    result.fenced, t.contained, t.restored, result.lookupAt, t.reconciled, t.activated];
  expect(times).toEqual([...times].sort((a, b) => a - b));
  expect(Math.min(t.read, t.write, t.provider, t.acl)).toBeGreaterThanOrEqual(t.activated);
  expect(t.F7).toBeGreaterThanOrEqual(Math.max(t.F1, t.read, t.write, t.provider, t.acl));
  run.verified.add('observer');
}
it('R06 correlates accepted sends, durable ACK and the independent clock', observer);
function point(state: Pick<z.infer<typeof stores>, 'target' | 'storage' | 'journal' | 'streams'>) {
  return { candidateId: run.header.candidateId, status: 'PASS',
    projectionSha256: digest([state.target, state.storage]), ledgerSha256: digest([state.journal, state.streams]) };
}
it('R07 prepares the D07 record for MB4-097 subject to the complete runner result', () => {
  const { S0, S1, recovered, timeline, metrics } = run.observed;
  expect(run.verified).toEqual(new Set(['candidate', 'stores', 'observer', ...domains.map((d) => 'domain-' + d), ...faults, ...controls]));
  const copies = [run.clean, run.resumed].map((receipt) => point({ target: receipt.target, storage: receipt.storage.sha256,
    journal: receipt.j.sha256, streams: receipt.storage.streams }));
  expect(copies).toEqual([point(S0), point(S0)]);
  const reconciliation = Object.fromEntries(domains.map((domain) => [domain, reconcile(domain)]));
  const recovery = { ...run.header, timeline, ...metrics, reconciliation, copyReceipts: run.copyReceipts,
    copies, S0: point(S0), S1: point(S1), recovered: point(recovered) };
  process.stdout.write(JSON.stringify({ task: 'MB4-094', draft: recovery }) + '\n');
});
