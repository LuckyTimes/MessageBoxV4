import { createHash } from 'node:crypto';
import { readFileSync, realpathSync, statSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, it } from 'vitest';
import { z } from 'zod';

const root = resolve(fileURLToPath(new URL('../../../../', import.meta.url)));
const plan = 'memory/plans/0067-messagebox-v4/';
const base = 'docs/acceptance/final-parity';
const snapshot = 'f086561144d170f68ebd14b21418d97c61e9cf26b7e064010e642680a81a19ee';
const name = z.string().min(1);
const digest = z.string().regex(/^(?!0{64}$)[a-f0-9]{64}$/u);
const names = z.array(name).nonempty();
const sha = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');

function bytes(path: string) {
  const resolved = resolve(root, path);
  if (!resolved.startsWith(root + sep) || realpathSync(resolved) !== resolved || !statSync(resolved).isFile())
    throw new Error('Unbound evidence path');
  return readFileSync(resolved);
}
function pinned(path: string, hash: string | undefined) {
  const data = bytes(path);
  if (sha(data) !== digest.parse(hash)) throw new Error('Artifact revision differs');
  return data;
}
function json(data: Buffer): unknown {
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(data));
}
const fact = z.object({
  owner: name, artifact: name, pointer: z.string(), status: name, cases: names, observation: name,
});
const row = z.object({
  id: name, source: name, line: z.int().positive(), expected: name, steps: name, context: names,
  implementation: names, receipts: names, gapOwners: names, scenarios: names, fr: names, tasks: names,
  facts: z.array(fact), factRefs: names.optional(), remaining: names, currentRun: z.literal('NOT_RUN'),
  actual: z.null(), parity: z.literal('UNVERIFIED'), exception: z.null(),
});
const cell = z.object({
  id: name, audit: names, role: name, profile: name, provider: name, chatKind: name, direction: name, operation: name,
  support: z.enum(['true', 'false', 'unknown']), observed: name, pointer: name, artifact: name,
  currentRun: z.literal('NOT_RUN'), native: z.literal('NOT_RUN'),
});
const report = z.object({
  task: z.literal('MB4-098'), rows: z.array(row), artifacts: z.record(name, digest),
  markdownSha256: digest, cells: z.array(cell), directDependencies: names,
  revision: z.object({ sourceRevision: name, registryProjectionSha256: digest, candidateId: z.null() }),
  owners: z.record(name, z.object({ receipt: name, currentFiles: z.array(name) })),
  differential: z.object({ pairs: name, differences: z.array(z.object({ decision: name })) }),
  execution: z.object({ status: z.literal('NOT_RUN'), executed: z.literal(0), negativeControls: z.record(name, name) }),
  security: z.object({ original503: z.array(z.object({ id: name, http: z.literal(503), status: z.literal('FAIL') })) }),
  approvedExceptions: z.array(z.never()), releaseDecision: z.literal('NO_GO'),
  parityProven: z.literal(false), productReady: z.literal(false), releaseReady: z.literal(false),
  operationalAuthorization: z.literal(false), live: z.literal('NOT_RUN'),
}).parse(json(pinned(base + '-evidence.json', snapshot)));
const registry = z.object({
  meta: z.object({ sourceSha: name }), requirements: z.array(z.object({ id: name })),
  capabilityCoverage: z.record(name, names),
  tasks: z.array(z.object({ id: name, requirements: z.array(name), capabilities: z.array(name), dependencies: z.array(name) })),
}).parse(json(bytes(plan + 'tasks.json')));
const reference = (path: string) => pinned(path, report.artifacts[path]);
const document = pinned(base + '.md', report.markdownSha256).toString('utf8');
const inventory = { UI: 45, BE: 41, CH: 26, INT: 14, OPS: 21, TARGET: 10, QA: 45, FR: 28 };
const expectedIds = Object.entries(inventory).flatMap(([prefix, count]) =>
  Array.from({ length: count }, (_, i) => prefix + '-' + String(i + 1).padStart(3, '0')));
const audit = report.rows.filter(r => !r.id.startsWith('FR-'));
const exact = (a: readonly string[], b: readonly string[]) =>
  a.length === new Set(a).size && JSON.stringify([...a].sort()) === JSON.stringify([...b].sort());
const keys = (rows: readonly { id: string }[]) => rows.map(r => r.id);
const projection = registry.tasks.map(t => [t.id, [...t.requirements].sort(), [...t.capabilities].sort()]);
const sourceLines = new Map<string, string[]>();
function sourceAt(path: string, line: number) {
  const lines = sourceLines.get(path) ?? reference(path).toString('utf8').split('\n');
  sourceLines.set(path, lines);
  return lines[line - 1];
}
const records = new Map<string, unknown>();
function dereference(path: string, pointer: string) {
  let value: unknown = records.get(path) ?? json(reference(path));
  records.set(path, value);
  for (const part of pointer.split('/').slice(1)) {
    if (!value || typeof value !== 'object' || !Object.hasOwn(value, part)) throw new Error('Missing observation');
    value = Reflect.get(value, part);
  }
  return value;
}
function verifyRow(r: z.infer<typeof row>) {
  expect(sourceAt(r.source, r.line)).toContain(r.id);
  const links = registry.tasks.filter(t => t.capabilities.includes(r.id) || t.requirements.includes(r.id));
  expect(exact(r.tasks, keys(links))).toBe(true);
  for (const owner of [...r.receipts, ...r.implementation, ...r.gapOwners]) {
    const file = report.owners[owner]?.receipt;
    expect(file && report.artifacts[file]).toBeTruthy();
  }
  if (r.id.startsWith('FR-')) {
    expect(exact(r.factRefs ?? [], keys(audit.filter(a => a.fr.includes(r.id))))).toBe(true);
    return;
  }
  expect(exact(r.tasks, registry.capabilityCoverage[r.id] ?? [])).toBe(true);
  expect(exact(r.fr, [...new Set(links.flatMap(t => t.requirements))])).toBe(true);
  expect(r.scenarios).toEqual((r.id.startsWith('TARGET-') ? ['platform'] : ['A', 'B']).map(v => 'V4/' + r.id + '/' + v));
  expect(r.facts.length).toBeGreaterThan(0);
  for (const f of r.facts) expect(dereference(f.artifact, f.pointer)).toBeDefined();
}

it('binds the seven registers, FR inventory, decisions and exact task links', () => {
  expect(report.revision.sourceRevision).toBe('c5148946340d06c9549ea3a539daab723c88fad5');
  expect(registry.meta.sourceSha).toBe(report.revision.sourceRevision);
  expect(sha(JSON.stringify(projection))).toBe(report.revision.registryProjectionSha256);
  expect(exact(keys(report.rows), expectedIds)).toBe(true);
  const scenarios = report.rows.flatMap(r => r.scenarios);
  expect(scenarios).toHaveLength(422);
  expect(new Set(scenarios).size).toBe(scenarios.length);
  for (const owner of Object.values(report.owners)) {
    expect(owner.currentFiles.every(path => Object.hasOwn(report.artifacts, path))).toBe(true);
  }
  expect(exact(keys(audit), Object.keys(registry.capabilityCoverage))).toBe(true);
  expect(exact(keys(registry.requirements), expectedIds.filter(id => id.startsWith('FR-')))).toBe(true);
  expect(registry.tasks.find(t => t.id === 'MB4-098')?.dependencies).toEqual(report.directDependencies);
});
it('requires individual artifacts and one published line for every criterion', () => {
  expect(Object.keys(report.artifacts).every(path => reference(path).length > 0)).toBe(true);
  const lines = [...document.matchAll(/^\| \[([A-Z]+-\d{3})\]\(.*\bNOT_RUN \|$/gmu)];
  expect(exact(lines.map(m => name.parse(m[1])), expectedIds)).toBe(true);
});
it.each(report.rows)('traces $id to its source, owners and exact prior observations', verifyRow);
it('keeps all three unresolved login failures after the fixture change', () => {
  expect(keys(report.security.original503)).toEqual(['F04-1', 'F04-2', 'F04-3']);
});
it('retains the initial DR-09 defects independently of the eight follow-up pairs', () => {
  expect(report.differential.differences.filter(d => d.decision === 'DEFECT')).toHaveLength(2);
});
it('requires the complete D08 context and distinguishes refusal from support', () => {
  expect(report.cells).toHaveLength(365);
  expect(new Set(keys(report.cells)).size).toBe(365);
  expect(['true', 'false', 'unknown'].map(v => report.cells.filter(c => c.support === v).length)).toEqual([157, 149, 59]);
});
it.each(report.cells)('retains $id as a versioned observation only', c => {
  const { id, provider, chatKind, direction, operation, profile } = c;
  const source = dereference(c.artifact, c.pointer.replace(/\/finalD08$/u, ''));
  expect(source).toMatchObject({ id, provider, chatKind, direction, operation, profile });
  expect(dereference(c.artifact, c.pointer)).toMatchObject({ supportState: c.support, observedOutcome: c.observed, role: c.role });
  expect(c.audit.every(id => audit.some(r => r.id === id))).toBe(true);
});

// Use the existing MB4-021 comparator. Only observationId and observedAt are disposable.
type Callable = (...values: unknown[]) => unknown;
const callable = z.custom<Callable>(v => typeof v === 'function');
const url = new URL('../../../../docker/verification/messagebox-canonical.mjs', import.meta.url);
const oracle = z.object({ compareOutcomes: callable, guardSynthetic: callable, classifyRunner: callable })
  .parse(await import(url.href));
const result = z.object({ status: name, differences: z.array(name) });
const pair = z.object({
  tag: z.enum(['bind-inbound-0', 'bind-inbound-1', 'transfer-inbound-0', 'transfer-inbound-1']),
  eventKind: z.enum(['direct', 'absent']), historyParity: z.literal(true), author: z.tuple([name, name]),
  versions: z.array(z.array(z.int()).length(3)).length(2),
  outcomes: z.array(z.array(z.tuple([z.int(), name.nullable()])).length(2)).length(2),
  group: z.tuple([name, name]), polls: z.tuple([z.int(), z.int()]), acks: z.tuple([z.literal(1), z.literal(1)]),
  posts: z.tuple([z.literal(0), z.literal(0)]), events: z.literal(1), session: z.boolean(),
});
const corpus = z.object({ pairs: z.array(pair).length(8), negative: z.array(z.object({ priorRejected: z.literal(true) })).length(3) })
  .parse(json(reference(report.differential.pairs)));
it('keeps both event forms for each interleaving', () => {
  expect(new Set(corpus.pairs.map(p => p.eventKind + '/' + p.tag)).size).toBe(8);
});
function observe(p: z.infer<typeof pair>, side: 0 | 1) {
  const version = side ? 'v4' : 'v3';
  const run = name.parse(process.env['RUN_ID']);
  const store = 'memory:' + run + ':' + version;
  oracle.guardSynthetic({ root, run, seed: process.env['SEED'], family: 'differential',
    url: 'http://web:8080', store, version });
  const input = { command: p.tag, kind: p.eventKind };
  const isolated = new Map([[store, structuredClone(input)]]);
  const providerRequests = { polls: p.polls[side], acks: p.acks[side], posts: p.posts[side] };
  return { input: isolated.get(store), outcome: { author: p.author[side] }, acl: { historyGroup: p.group[side] },
    dataEffects: { events: p.events, session: p.session }, providerRequests, observationId: version };
}
it.each(corpus.pairs)('compares the two recorded sides of $eventKind $tag', p => {
  const compared = result.parse(oracle.compareOutcomes(observe(p, 0), observe(p, 1)));
  const extraPoll = p.tag === 'bind-inbound-1';
  expect(p.polls).toEqual(extraPoll ? [1, 2] : [1, 1]);
  expect(compared.differences).toEqual(extraPoll ? ['providerRequests'] : []);
  expect(compared.status).toBe(extraPoll ? 'FAIL' : 'PASS');
  const binding = p.tag.startsWith('bind-');
  const conflict = p.tag.endsWith('-0');
  const after = binding ? [conflict ? 1 : 2, 1, 8] : [2, 1, 7];
  expect(p.versions).toEqual([binding ? [1, 0, 7] : [1, 1, 7], after]);
  const final = extraPoll ? [503, 'DEPENDENCY_UNAVAILABLE'] : [201, null];
  expect(p.outcomes[1]).toEqual(conflict
    ? [[201, null], [409, 'VERSION_CONFLICT']] : [[200, null], final]);
  expect(p.session).toBe(p.tag !== 'transfer-inbound-1');
  expect(p.author).toEqual(['peer', 'peer']);
  expect(p.group).toEqual(p.tag === 'transfer-inbound-1' ? ['G2', 'G2'] : ['G1', 'G1']);
});

const control = {
  input: { tenant: 'A', command: 'read', order: [1, 2] }, outcome: { http: 403, code: 'csrf_invalid' },
  acl: { allowed: false }, dataEffects: { writes: 0, expiresAt: 12 }, providerRequests: [],
};
const mutations: [string, unknown][] = [
  ['input', { ...control.input, tenant: 'B' }], ['input', { ...control.input, order: [2, 1] }],
  ['outcome', { http: 401, code: 'SESSION_UNAVAILABLE' }], ['acl', { allowed: true }],
  ['dataEffects', { writes: 0, expiresAt: 13 }], ['providerRequests', [{ operation: 'send' }]],
];
it.each(mutations)('detects a change in %s to %j', (key, value) => {
  const diff = result.parse(oracle.compareOutcomes(control, { ...control, [key]: value }));
  expect(diff.differences).toEqual([key]);
});
// Control observations exercise the gate only. No product run is inferred.
const revision = sha('synthetic-control');
const artifact = report.differential.pairs;
const fixture = {
  ids: keys(report.rows), artifact, hash: digest.parse(report.artifacts[artifact]),
  candidate: revision, tested: revision, selected: expectedIds.length, executed: expectedIds.length,
  skipped: 0, failed: 0, exit: 0, signal: '', stdout: '',
  roles: ['owner', 'manager', 'supervisor'], widths: ['320', '375', '768', '1024', '1440'],
  tenants: ['A', 'B'], modes: ['standalone', 'full_iframe', 'dialog_iframe'],
  providers: ['telegram', 'whatsapp', 'max'], directions: ['incoming', 'outgoing'],
  chatKinds: ['direct', 'group', 'channel'], status: 'PASS', approval: false,
  support: 'false', actual: 'refused', effects: 0,
};
type Evidence = typeof fixture;
function matchesArtifact(input: Evidence): boolean {
  return (
    input.artifact === artifact &&
    input.hash === report.artifacts[artifact] &&
    sha(bytes(input.artifact)) === input.hash &&
    digest.safeParse(input.candidate).success &&
    input.tested === input.candidate
  );
}

function matchesSupport({ support, actual, effects }: Evidence): boolean {
  if (support === 'true') return actual === 'sent' && effects === 1;
  if (support === 'false') return actual === 'refused' && effects === 0;
  return support === 'unknown' && actual === 'unknown-no-grant' && effects === 0;
}

function admits(input: Evidence) {
  const runner = z.object({ status: name }).parse(oracle.classifyRunner(input));
  const axes = ['tenants', 'roles', 'widths', 'modes', 'providers', 'directions', 'chatKinds'] as const;
  return (
    runner.status === 'PASS' &&
    input.status === 'PASS' &&
    !input.approval &&
    matchesArtifact(input) &&
    input.selected === input.ids.length &&
    input.selected === input.executed &&
    exact(input.ids, expectedIds) &&
    axes.every((key) => exact(input[key], fixture[key])) &&
    matchesSupport(input)
  );
}
it('admits a fully observed unsupported refusal without granting the action', () => {
  expect(admits(fixture)).toBe(true);
});
it('requires a real observation of support, refusal or unknown without a grant', () => {
  expect(admits({ ...fixture, support: 'true', actual: 'sent', effects: 1 })).toBe(true);
  expect(admits({ ...fixture, support: 'unknown', actual: 'unknown-no-grant' })).toBe(true);
  expect(admits({ ...fixture, support: 'unknown' })).toBe(false);
  expect(admits({ ...fixture, support: 'true' })).toBe(false);
  expect(admits({ ...fixture, actual: 'sent', effects: 1 })).toBe(false);
});
it('rejects a different build, incomplete coverage or a mixed receipt', () => {
  const changes: Partial<Evidence>[] = [
    { tested: sha('other') }, { roles: ['owner'] }, { widths: ['1440'] }, { modes: ['standalone'] },
    { directions: ['incoming'] }, { chatKinds: ['direct'] }, { failed: 1 }, { exit: 1 },
    { artifact: base + '.md', hash: report.markdownSha256 }, { executed: 1 },
  ];
  for (const change of changes) expect(admits({ ...fixture, ...change })).toBe(false);
});
const faults: [string, Partial<Evidence>][] = [
  ['missing-row', { ids: expectedIds.slice(1), selected: 229, executed: 229 }], ['duplicate', { ids: [...expectedIds, 'QA-042'] }],
  ['orphan', { ids: [...expectedIds.slice(1), 'UI-999'] }], ['missing-artifact', { artifact: '' }],
  ['hash', { hash: sha('modified') }], ['zero-selection', { selected: 0, executed: 0 }],
  ['skip', { skipped: 1 }], ['expected-red', { stdout: 'EXPECTED RED' }],
  ['interrupted', { signal: 'SIGTERM' }], ['contexts', { tenants: ['A'] }],
  ['provider', { providers: ['telegram'] }], ['contradiction', { effects: 1 }],
  ['waiver', { approval: true }], ['unknown', { status: 'UNVERIFIED' }],
];
it.each(faults)('rejects %s in the evidence gate', (id, change) => {
  expect(report.execution.negativeControls[id]).toBeTruthy();
  expect(admits({ ...fixture, ...change })).toBe(false);
});
it('retains every named negative control', () => {
  expect(exact(faults.map(([id]) => id), Object.keys(report.execution.negativeControls))).toBe(true);
});
it('refuses to promote the reviewed inventory to product acceptance', () => {
  expect(admits({ ...fixture, status: report.execution.status, executed: report.execution.executed })).toBe(false);
});
