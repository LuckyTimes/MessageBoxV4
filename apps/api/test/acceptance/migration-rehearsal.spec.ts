import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, expect, it } from 'vitest';
import { z } from 'zod';
const root = fileURLToPath(new URL('../../../../', import.meta.url));
const cache = '.cache/messagebox-v4/';
const selected = cache + 'MB4-093/selected/';
const origin = 'f92e643f10b98281b5c96ea35b00c93123c771db5f050e3af3e89fe87c87e786';
const logicalB = '9bab11bb8bff11d3566755d838b31f84429745a5672838dad9e88667e512b02a';
const manifest = '62026a04fcab84ec587d6144b23f4fb686239f82bc72b8c878300bb832d958c4';
const sha = z.string().regex(/^(?!0{64}$)[a-f0-9]{64}$/u);
const count = z.int().nonnegative();
const zero = z.literal(0);
const hashes = z.record(z.string(), sha);
const job = z.strictObject({ job: z.string().regex(/^job-[a-z0-9-]{1,32}$/u), sha256: sha });
const pins = z.strictObject({
  run: z.string().regex(/^rehearsal-[a-z0-9-]{1,30}$/u), sourceId: sha, indexSha256: sha,
  candidateId: sha, readySha256: sha, clean: job, pausedSha256: sha, resumed: job, returned: job,
  integrationSha256: sha, observationsSha256: sha, matrixSha256: sha,
});
const snapshot = z.strictObject({
  data: sha, schema: sha, roles: sha, ledger: z.array(z.string()).length(108),
});
const backup = z.strictObject({ 'empty.pgdump': sha, 'empty-files.tar': sha, 'readback.json': sha });
const veto = { dispatchAllowed: z.literal(false), activationAllowed: z.literal(false) };
const table = z.strictObject({ count, sha256: sha });
const fact = z.strictObject({ rows: count, sha256: sha });
const stream = z.strictObject({
  account: sha, provider: z.enum(['telegram', 'whatsapp', 'max']), cursor: sha, events: sha,
  ack: z.literal(1), checkpoint: z.literal(2), durable: z.literal(3),
  states: z.tuple([z.literal('suppressed'), z.literal('committed'), z.literal('pending')]),
});
const step = z.object({ step: z.int().positive(), xid: z.string().regex(/^[0-9]+$/u), sha256: sha });
const receipt = z.object({
  task: z.literal('MB4-122'), job: job.shape.job, syntheticOnly: z.literal(true), ...veto,
  productReady: z.literal(false), ackAllowed: z.literal(false), cleanupAllowed: z.literal(false),
  binding: z.strictObject({
    origin: z.literal(origin), sourceId: sha, indexSha256: sha, run: pins.shape.run, candidateId: sha,
    readySha256: sha, logicalB: z.literal(logicalB), manifest: z.literal(manifest), physical: sha,
    boundary: z.literal('synthetic-mb4-121-b-0107-1'), importer: hashes, backup,
  }),
  j: z.strictObject({ receipts: z.tuple([sha, sha]), sha256: sha }),
  source: z.strictObject({ tables: z.record(z.string(), table), sequences: z.record(z.string(), z.tuple([z.string(), z.boolean()])) }),
  storage: z.strictObject({
    sha256: sha, files: count, media: z.literal(5), streams: z.array(stream).length(5),
    native: z.strictObject({ tables: z.literal(34), accounts: z.literal(5), units: z.int().positive(),
      sqlite: z.string().min(1), method: z.literal('cold-closed') }),
    source: z.record(z.string(), fact),
    closed: z.record(z.string(), fact.extend({ reason: z.string().min(1) })),
  }),
  restored: snapshot, dump: sha, cursor: count,
  trace: z.array(step.extend({ cursor: count, event: z.string(), sha256: sha.optional() }).strict()),
});
const complete = receipt.extend({
  state: z.literal('READBACK_COMPLETE'), cursor: z.literal(6), repeatWrites: zero,
  target: z.record(z.string(), table), resumedFrom: sha.optional(),
}).strict();
const paused = receipt.extend({ state: z.literal('PENDING_READBACK'), cursor: z.literal(3), pending: step.strict() }).strict();
const digest = (value: unknown) => createHash('sha256').update(JSON.stringify(value)).digest('hex');
function bytes(name: string, pin?: string) {
  const path = resolve(root, name);
  if (!path.startsWith(resolve(root) + sep) || realpathSync(path) !== path || !statSync(path).isFile())
    throw new Error('Unbound rehearsal artifact');
  const content = readFileSync(path);
  if (pin && createHash('sha256').update(content).digest('hex') !== pin)
    throw new Error('Rehearsal artifact drift');
  return content;
}
function read<T>(name: string, schema: z.ZodType<T>, pin?: string): T {
  const content = bytes(name, pin);
  try {
    return schema.parse(JSON.parse(content.toString('utf8')));
  } catch {
    throw new Error('Missing or incompatible rehearsal evidence in ' + name);
  }
}
function openJob(input: z.infer<typeof job>) {
  const dir = cache + 'MB4-122/' + input.job + '/';
  const result = read(dir + 'readback.json', complete, input.sha256);
  expect(result.job).toBe(input.job);
  bytes(dir + 'post-import.pgdump', result.dump);
  return result;
}
function load() {
  const p = read(selected + 'pins.json', pins);
  const base = cache + 'MB4-121/' + p.run + '/mb4-121/';
  const fault = cache + 'MB4-122/' + p.resumed.job + '/';
  const pause = read(fault + 'paused.json', paused, p.pausedSha256);
  bytes(fault + 'paused.pgdump', pause.dump);
  return { p, base, pause, clean: openJob(p.clean), resumed: openJob(p.resumed), returned: openJob(p.returned) };
}
let run: ReturnType<typeof load>;
beforeAll(() => { run = load(); });
function verifyCandidate() {
  const { p, base, clean } = run;
  const dir = cache + 'MB4-121/inputs-' + p.sourceId + '/';
  const index = read(dir + 'index.json', z.object({
    sourceId: z.literal(p.sourceId), candidateId: z.null(), logicalB: z.literal(manifest), artifacts: hashes,
  }), p.indexSha256);
  const locked = read(dir + 'source.json', z.object({ source: hashes }), p.sourceId);
  const candidate = read(base + 'candidate.json', z.object({
    sourceId: z.literal(p.sourceId), logicalB: z.literal(logicalB), B: hashes,
    migrations: z.array(z.object({ createdAt: count, sha256: sha, tag: z.string() })).length(108),
  }), p.candidateId);
  expect(new Set([origin, p.sourceId, p.candidateId, logicalB]).size).toBe(4);
  expect(clean.binding).toMatchObject({ run: p.run, sourceId: p.sourceId, indexSha256: p.indexSha256,
    candidateId: p.candidateId, readySha256: p.readySha256, physical: digest(candidate.B) });
  expect(candidate.migrations.at(-1)?.tag).toBe('0107_mb4_security_052_003');
  expect(clean.restored.ledger).toEqual(candidate.migrations.map((m) => m.sha256 + '|' + String(m.createdAt)));
  const logical = read(dir + 'B/manifest.json', z.object({
    scope: z.literal('synthetic'), logicalId: z.literal(logicalB), files: hashes, mapping: sha, state: sha,
  }), manifest);
  expect(index.artifacts).toEqual({ ...logical.files, 'manifest.json': manifest });
  expect(candidate.B).toMatchObject(Object.fromEntries(Object.entries(index.artifacts).filter(([k]) => !k.startsWith('j/'))));
  expect(clean.storage.files).toBe(Object.keys(candidate.B).length + clean.storage.media);
  for (const [file, pin] of Object.entries(index.artifacts)) bytes(dir + 'B/' + file, pin);
  bytes('migration/messagebox-v3/mapping.json', logical.mapping);
  bytes('migration/messagebox-v3/provider-state-manifest.json', logical.state);
  verifySource(locked.source, clean.binding.importer);
}
it('B01 binds the new source, 0107 catalogue, physical B and exact importer', verifyCandidate);
function verifySource(files: Record<string, string>, importer: Record<string, string>) {
  const kit = 'migration/messagebox-v3/mb4-122/';
  const list = bytes(cache + 'MB4-098/b0107/files.sha256', '1880e32362e9d36b1577474df47284042fc24fc59955f98a65c2481a976066a5');
  const offset = 64 + ('  prog/' + kit).length;
  const entries = list.toString('utf8').trim().split('\n').map((line) => [line.slice(offset), line.slice(0, 64)] as const);
  expect(importer).toEqual(Object.fromEntries(entries));
  const spec = 'apps/api/test/acceptance/migration-rehearsal.spec.ts';
  bytes(spec, sha.parse(files[spec]));
  for (const [file, pin] of Object.entries(importer)) {
    expect(files[kit + file]).toBe(pin);
    bytes(kit + file, pin);
  }
}
it('B02 verifies the empty restore and both refusal controls for each member', () => {
  const { p, base, clean } = run;
  const ready = read(base + 'ready.json', z.object({
    sourceId: z.literal(p.sourceId), candidateId: z.literal(p.candidateId), synthetic: z.literal(true),
    ...veto, backup, readback: snapshot, smoke: sha, refusals: z.array(z.tuple([z.string(), z.string()])),
  }), p.readySha256);
  expect(clean.restored).toEqual(ready.readback);
  expect(clean.binding.backup).toEqual(ready.backup);
  expect(read(base + 'pre-import/readback.json', snapshot, ready.backup['readback.json'])).toEqual(ready.readback);
  const expected = Object.keys(ready.backup).flatMap((key) => [[key, 'absent'], [key, 'altered']]);
  expect(ready.refusals.map(([key, fault]) => key + fault).sort()).toEqual(expected.map((pair) => pair.join('')).sort());
  bytes(base + 'pre-import/empty.pgdump', ready.backup['empty.pgdump']);
  bytes(base + 'pre-import/empty-files.tar', ready.backup['empty-files.tar']);
  bytes(base + '../smoke.json', ready.smoke);
});
function inventory() {
  const prior = read(cache + 'MB4-122/handoff.json', z.object({ sourceCounts: z.record(z.string(), count) }),
    '97a18e69551694b1f114c8f7845805429271b5c434de06159fefc649974c9f7b');
  const expected = read('docs/acceptance/migration-rehearsal-evidence.json', z.object({
    phases: z.array(z.record(z.string(), z.int().positive())).length(6), holds: z.record(z.string(), z.string()),
  }), run.p.matrixSha256);
  return { counts: prior.sourceCounts, ...expected };
}
function verifySourceRows() {
  const { counts, holds } = inventory();
  const { source, storage } = run.clean;
  expect(source.sequences).toEqual({ account_log_id_seq: ['9007199254741005', true], audit_id_seq: ['9007199254740994', true] });
  expect(Object.keys(source.tables).sort()).toEqual(Object.keys(counts).map((k) => 'source_b.' + k).sort());
  expect(Object.keys(storage.source).sort()).toEqual(Object.keys(counts).sort());
  expect(Object.keys(storage.closed).sort()).toEqual(Object.keys(holds).sort());
  for (const [name, n] of Object.entries(counts)) {
    expect(source.tables['source_b.' + name]?.count).toBe(n);
    expect(storage.source[name]?.rows).toBe(n);
  }
  for (const [name, reason] of Object.entries(holds)) {
    const held = storage.closed[name];
    expect(held?.reason).toBe(reason);
    if (name === 'attachment') expect(held?.rows).toBe(5);
    else if (name === 'call_history') expect(held?.rows).toBe(2);
    else expect(held).toMatchObject(storage.source[name] ?? { rows: -1 });
  }
}
it('B03 reconciles each source relation, both bigint sequences and closed subsets', verifySourceRows);
const empty = { count: 0, sha256: createHash('sha256').digest('hex') };
function verifyBatches() {
  const { clean, resumed } = run;
  const { tables } = read('apps/api/drizzle/meta/0107_snapshot.json', z.object({ tables: z.record(z.string(), z.unknown()) }),
    '1568883f21634ac12af608cb3eab10a761e76f520a15db1da152ee575a2996d8');
  const names = Object.keys(tables).sort();
  expect(Object.keys(clean.target).sort()).toEqual(names);
  const state: Record<string, z.infer<typeof table>> = Object.fromEntries(names.map((k) => [k, empty]));
  const steps = inventory().phases.map((phase) => {
    for (const [key, n] of Object.entries(phase)) {
      const row = table.parse(clean.target[key]);
      expect(state[key]).toEqual(empty);
      expect(row.count).toBe(n);
      expect(row.sha256).not.toBe(empty.sha256);
      state[key] = row;
    }
    return digest(state);
  });
  expect(clean.target).toEqual(state);
  expect(clean.trace.filter((s) => s.event === 'committed').map((s) => s.sha256)).toEqual(steps);
  expect(resumed.trace.map((s) => s.sha256)).toEqual(clean.trace.map((s) => s.sha256));
}
it('B04 checks every 0107 signature per commit and empty runtime authority', verifyBatches);
it('B05 matches each stopped native owner to its own cursor and event order', () => {
  const { clean, base } = run;
  const b = read(base + 'B/boundary.json', z.object({ accounts: z.array(z.object({
    id: z.string(), cursor: z.string(), provider: z.string(), stopped: z.literal(true),
  })).length(5) }), 'b1ea243c1d2b169841b2e0b1db210289300cd46548b5dfbfbe722cecb85cc5d7');
  expect(clean.storage.streams).toMatchObject(b.accounts.map((a) => ({
    account: digest(a.id), cursor: digest(a.cursor), provider: a.provider,
  })));
  expect(new Set(clean.j.receipts).size).toBe(2);
});
function verifyJournal() {
  const { p, clean, pause, resumed, returned } = run;
  const jobs = [p.clean, p.resumed, p.returned];
  expect(new Set(jobs.map((j) => j.job)).size).toBe(3);
  expect(new Set(jobs.map((j) => j.sha256)).size).toBe(3);
  expect(clean.resumedFrom).toBeUndefined();
  expect(returned.resumedFrom).toBeUndefined();
  const withoutXid = ({ step, cursor, event, sha256 }: (typeof clean.trace)[number]) => [step, cursor, event, sha256];
  const sequence = clean.trace.map(({ step, cursor, event }) => [step, cursor, event]);
  expect(sequence).toEqual([[1, 1, 'committed'], [2, 2, 'committed'], [3, 2, 'aborted'],
    [3, 3, 'committed'], [4, 4, 'committed'], [5, 5, 'committed'], [6, 6, 'committed']]);
  expect(new Set(clean.trace.map((s) => s.xid)).size).toBe(7);
  expect(pause.job).toBe(resumed.job);
  expect(pause.trace).toHaveLength(4);
  expect(resumed.trace.slice(0, 4)).toEqual(pause.trace);
  expect(resumed.resumedFrom).toBe(p.pausedSha256);
  expect(resumed.trace[4]).toEqual({ ...pause.pending, step: 4, cursor: 4, event: 'recovered_from_readback' });
  expect(pause.pending.step).toBe(4);
  expect(resumed.trace.map((s) => [s.step, s.cursor, s.event])).toEqual(sequence.with(4, [4, 4, 'recovered_from_readback']));
  expect(returned.trace.map(withoutXid)).toEqual(clean.trace.map(withoutXid));
  for (const copy of [pause, resumed, returned]) {
    expect(copy.binding).toEqual(clean.binding);
    expect(copy.restored).toEqual(clean.restored);
    expect(copy.source).toEqual(clean.source);
    expect(copy.storage).toEqual(clean.storage);
    expect(copy.j.sha256).toBe(clean.j.sha256);
  }
  expect(resumed.target).toEqual(clean.target);
  expect(returned.target).toEqual(clean.target);
}
it('B06 resolves P3 abort, P4 lost acknowledgement and pre-effect reimport without drift', verifyJournal);
it('B10 requires the completed MB4-089 record for these observations', () => {
  const id = z.literal('MB4-089');
  const result = z.union([z.object({ task: id }), z.object({ taskId: id })]);
  read(selected + 'integration.json', result.and(z.object({ status: z.literal('DONE'), taskDone: z.literal(true) })), run.p.integrationSha256);
});
const domains = ['business', 'acl', 'history', 'media', 'inbound'] as const;
const refusals = ['attachment-missing', 'attachment-corrupt', 'owner', 'tenant', 'key', 'wal', 'manifest',
  'mapping', 'receipt', 'fence', 'concurrent', 'copy-fault', 'early-ack'] as const;
const surfaces = ['roles', 'historical', 'collisions', 'purge', 'ttl', 'community', 'reads', 'calls', 'media',
  'standalone', 'full', 'dialog', 'replay', 'origin', 'revocation', 'unknown', 'commit-ack'] as const;
const comparison = z.strictObject({ checked: z.int().positive(), before: sha, clean: sha, resumed: sha, returned: sha, evidence: sha });
function observations() {
  const { p } = run;
  const evidence = read(selected + 'observations.json', z.strictObject({
    candidateId: z.literal(p.candidateId), readySha256: z.literal(p.readySha256), logicalB: z.literal(logicalB),
    receipts: z.tuple([z.literal(p.clean.sha256), z.literal(p.resumed.sha256), z.literal(p.returned.sha256)]),
    integrationSha256: z.literal(p.integrationSha256), network: z.literal('none'), observer: sha,
    externalRequests: zero, sends: zero, logins: zero, logouts: zero, ackAdvances: zero, secretHits: zero,
    orphans: zero, unexplained: zero, unresolvedQuarantine: zero, foreignEffects: zero, revived: zero,
    tenants: z.record(z.enum(['A', 'B']), z.record(z.enum(domains), comparison)),
    surfaces: z.record(z.enum(surfaces), comparison),
    refusals: z.record(z.enum(refusals), z.strictObject({ exit: z.int().positive(), before: sha, after: sha, evidence: sha })),
  }), p.observationsSha256);
  const observer = read(selected + 'traces/' + evidence.observer + '.json', z.strictObject({
    candidateId: z.literal(p.candidateId), controlDetected: z.literal(true), windows: z.array(z.strictObject({
      receipt: sha, network: z.literal('none'), observed: z.int().positive(),
      externalRequests: zero, sends: zero, logins: zero, logouts: zero, ackAdvances: zero,
    })).length(3),
  }), evidence.observer);
  expect(observer.windows.map((w) => w.receipt)).toEqual(evidence.receipts);
  return evidence;
}
const stages = ['before', 'clean', 'resumed', 'returned'] as const;
function compare(key: string, row: z.infer<typeof comparison>) {
  const trace = read(selected + 'traces/' + row.evidence + '.json', z.object({
    key: z.literal(key), candidateId: z.literal(run.p.candidateId),
    facts: z.record(z.enum(stages), z.array(sha).length(row.checked)),
  }), row.evidence);
  for (const stage of stages) expect(digest(trace.facts[stage])).toBe(row[stage]);
  expect([row.clean, row.resumed, row.returned]).toEqual([row.before, row.before, row.before]);
}
it.each(domains)('B07 compares both tenant projections for %s', (domain) => {
  const { tenants } = observations();
  compare('A/' + domain, tenants.A[domain]);
  compare('B/' + domain, tenants.B[domain]);
});
it.each(surfaces)('B08 preserves %s after migration', (name) => compare(name, observations().surfaces[name]));
it.each(refusals)('B09 rejects %s without changing the last good state', (name) => {
  const row = observations().refusals[name];
  read(selected + 'traces/' + row.evidence + '.json', z.object({
    fault: z.literal(name), candidateId: z.literal(run.p.candidateId), exit: z.literal(row.exit),
    rejected: z.literal(true), sourceIntact: z.literal(true), writes: zero, sends: zero,
  }), row.evidence);
  expect(row.after).toBe(row.before);
});
