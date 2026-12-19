import assert from 'node:assert/strict';
import {
  cpSync,
  linkSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { afterEach, expect, it } from 'vitest';

import { isRecord, sha256 } from './backup-manifest.js';
import { dryRunImport } from './import.js';
import type { DryRunInput } from './import.js';

const inventory0073 = new URL('./fixtures/inventory-0073/', import.meta.url);
const targetSnapshot0107 = '../../apps/api/drizzle/meta/0107_snapshot.json';
const fixture = process.env['MB4_FIXTURE'];
const accepted = process.env['MB4_ACCEPTED'];
assert(fixture && accepted, 'The selected dry-run runner supplies the admitted synthetic inputs');
const workRoot: string = fixture;
const roots: string[] = [];

function readRecord(bytes: Uint8Array): Record<string, unknown> {
  const decoded: unknown = JSON.parse(Buffer.from(bytes).toString('utf8'));
  assert(isRecord(decoded));
  return decoded;
}

function readAdmission(index: number): DryRunInput['admitted'] {
  const { manifestSha256, graphSha256, targets } = readRecord(
    readFileSync(join(workRoot, 'admitted.json')),
  );
  assert(
    typeof manifestSha256 === 'string' && typeof graphSha256 === 'string' && Array.isArray(targets),
  );
  const target: unknown = targets[index];
  assert(isRecord(target));
  const { id, schemaSha256, logicalSha256, probesSha256, readySha256 } = target;
  assert(
    typeof id === 'string' && typeof schemaSha256 === 'string' && typeof logicalSha256 === 'string',
  );
  assert(typeof probesSha256 === 'string' && typeof readySha256 === 'string');
  return {
    manifestSha256,
    graphSha256,
    target: { id, schemaSha256, logicalSha256, probesSha256, readySha256 },
  };
}

function baseline(index = 0, root = accepted ?? ''): DryRunInput {
  const backup = join(root, 'backup');
  const target = join(root, index === 0 ? 'dest-a' : 'dest-b');
  const admitted = readAdmission(index);
  const file = (name: string): Buffer => readFileSync(join(target, name));
  return {
    admitted,
    snapshot: {
      manifest: readFileSync(join(backup, 'manifest.json')),
      schema: readFileSync(join(backup, 'schema.sql')),
      graph: readFileSync(join(workRoot, 'graph.json')),
      filesRoot: join(backup, 'files'),
    },
    metadata: {
      mapping: readFileSync(new URL('mapping.json', inventory0073)),
      providerState: readFileSync(new URL('provider-state-manifest.json', inventory0073)),
      targetSchema: readFileSync('apps/api/drizzle/meta/0073_snapshot.json'),
    },
    target: {
      kind: 'synthetic',
      id: admitted.target.id,
      schema: file('schema.sql'),
      logical: file('logical.sql'),
      probes: file('pg-probes'),
      ready: file('ready'),
    },
  };
}

function plan(
  input: DryRunInput,
): Extract<ReturnType<typeof dryRunImport>, { status: 'BLOCKED' }>['plan'] {
  const result = dryRunImport(input);
  expect(result).toMatchObject({
    status: 'BLOCKED',
    readyForImport: false,
    activationAllowed: false,
  });
  assert(result.status === 'BLOCKED');
  return result.plan;
}

function expectRefusal(input: DryRunInput, code: string): void {
  expect(dryRunImport(input)).toEqual({
    status: 'FAIL',
    readyForImport: false,
    activationAllowed: false,
    diagnostics: [{ code }],
  });
}

type EditGraph = (tables: Record<string, unknown>, graph: Record<string, unknown>) => void;

function staged(edit: EditGraph, admit = true): DryRunInput {
  const input = baseline();
  const graph = readRecord(input.snapshot.graph);
  const { tables } = graph;
  assert(isRecord(tables));
  edit(tables, graph);
  const bytes = Buffer.from(JSON.stringify(graph));
  return {
    ...input,
    admitted: admit ? { ...input.admitted, graphSha256: sha256(bytes) } : input.admitted,
    snapshot: { ...input.snapshot, graph: bytes },
  };
}

function rows(tables: Record<string, unknown>, entity: string): Record<string, unknown>[] {
  const result = tables[entity];
  assert(Array.isArray(result) && result.every(isRecord));
  return result;
}

function at(
  tables: Record<string, unknown>,
  entity: string,
  index: number,
): Record<string, unknown> {
  const row = rows(tables, entity)[index];
  assert(row);
  return row;
}

function copied(input: DryRunInput): DryRunInput {
  const root = mkdtempSync(join(workRoot, 'mutant-'));
  roots.push(root);
  const filesRoot = join(root, 'files');
  cpSync(input.snapshot.filesRoot, filesRoot, { recursive: true });
  return { ...input, snapshot: { ...input.snapshot, filesRoot } };
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true });
});

it('plans both accepted targets with identical deterministic projections and exact observed counts', () => {
  const a = plan(baseline());
  const b = plan(baseline(1));

  expect(plan(baseline())).toEqual(a);
  expect(b).toMatchObject({ projections: a.projections, projectionSha256: a.projectionSha256 });
  expect(b.pins.restore.id).not.toBe(a.pins.restore.id);
  expect(a).toMatchObject({ sourceUnits: 19, sourceFiles: 22, sourceBytes: 499946, rows: 25 });
  expect(a.order.map(({ entity, phase }) => [entity, phase])).toEqual([
    ['company', 'P1'],
    ['member', 'P2'],
    ['account', 'P2'],
    ['dialog', 'P3'],
    ['message', 'P4'],
    ['document', 'P5'],
    ['delivery', 'P6'],
  ]);
  expect(a.order.map(({ requires }) => requires)).toContainEqual([
    'conversation',
    'dialog',
    'purged_message_identity',
    'responsibility',
    'session_event_suppression',
    'work_group',
  ]);
  writeFileSync(join(workRoot, 'dry-run-a.json'), JSON.stringify(a, null, 2) + '\n');
  writeFileSync(join(workRoot, 'dry-run-b.json'), JSON.stringify(b, null, 2) + '\n');
});

it('preserves quarantined pending media and unknown sends with no release authority', () => {
  const result = plan(baseline());

  expect(result.projections.filter(({ quarantine }) => quarantine.pending_media)).toHaveLength(1);
  expect(
    result.projections.filter(({ quarantine }) => quarantine.unresolved_delivery),
  ).toHaveLength(2);
  expect(
    result.projections.filter(({ quarantine }) => quarantine.suppression_carrier_unproven),
  ).toHaveLength(1);
});

it.each(['queued', 'sending', 'unknown'])(
  'keeps %s delivery unresolved and distinct in hashes',
  (outcome) => {
    const input = staged((tables) => {
      at(tables, 'delivery', 1)['outcome'] = outcome;
    });
    const observation = plan(input);

    expect(
      observation.projections.filter(({ quarantine }) => quarantine.unresolved_delivery),
    ).toHaveLength(3);
    expect(observation.projectionSha256).not.toBe(plan(baseline()).projectionSha256);
  },
);

it.each([
  ['document', 'expires_at', '2026-11-30 00:00:00.123456+00'],
  ['message', 'history_group_id', null],
  ['delivery', 'provider_key', '0009007199254740993'],
] as const)('preserves %s %s without coercion', (entity, field, value) => {
  const changed = plan(
    staged((tables) => {
      at(tables, entity, 0)[field] = value;
    }),
  );
  expect(changed.projections.find((item) => item.entity === entity)?.sha256).not.toBe(
    plan(baseline()).projections.find((item) => item.entity === entity)?.sha256,
  );
});

it('keeps the full bigint sequence as text', () => {
  const changed = plan(
    staged((_, graph) => {
      graph['eventSeq'] = ['9007199254740993', true];
    }),
  );
  expect(changed.eventSeq).toEqual(['9007199254740993', true]);
});
it('closes on staged source graph drift with repeatable diagnostics', () => {
  const input = staged((_, graph) => {
    graph['eventSeq'] = ['118', true];
  }, false);

  expectRefusal(input, 'source_graph_drift');
});

it.each([
  ['snapshot', 'schema', 'source_schema_drift', undefined],
  ['snapshot', 'manifest', 'snapshot_drift', undefined],
  ['metadata', 'mapping', 'mapping_drift', './mapping.json'],
  ['metadata', 'providerState', 'provider_manifest_drift', './provider-state-manifest.json'],
  ['metadata', 'targetSchema', 'target_schema_drift', targetSnapshot0107],
  ['target', 'probes', 'target_identity', undefined],
] as const)('rejects changed %s %s', (component, field, code, file) => {
  const input = baseline();
  const bytes = file ? readFileSync(new URL(file, import.meta.url)) : Buffer.from('drift');

  expectRefusal({ ...input, [component]: { ...input[component], [field]: bytes } }, code);
});

it.each([
  ['dialog', 'account_id', 'dialog', 'account_id'],
  ['dialog', 'assigned_id', 'dialog', 'assigned_id'],
  ['member', 'tenant_id', 'account', 'id'],
  ['message', 'dialog_id', 'dialog', 'id'],
  ['document', 'message_id', 'message', 'id'],
])('rejects cross-tenant %s %s', (entity, field, foreign, related) => {
  expectRefusal(
    staged((tables) => {
      at(tables, entity, 0)[field] = at(tables, foreign, 1)[related];
    }),
    'foreign_relation',
  );
});

it.each([
  (tables: Record<string, unknown>) => {
    rows(tables, 'dialog').push(at(tables, 'dialog', 0));
  },
  (tables: Record<string, unknown>) => {
    at(tables, 'dialog', 0)['current_group_id'] = at(tables, 'dialog', 1)['current_group_id'];
  },
])('rejects ambiguous row identity or group scope (%#)', (edit) => {
  expectRefusal(staged(edit), 'ambiguous_map');
});

it.each(['boundary', 'snapshot_id', 'ack'])(
  'rejects SQL mixed with another provider %s',
  (field) => {
    const input = staged((tables) => {
      at(tables, 'delivery', 0)[field] = field === 'ack' ? '99' : 'foreign';
    });
    expectRefusal(input, 'account_checkpoint');
  },
);

it.each([
  '/synthetic-v3/docs/a/../b/attachment',
  '/synthetic-v3/private/shared.private_config/3/state.json',
  '/synthetic-v3/docs/b/attachment',
])('refuses unapproved document binding %#', (path) => {
  expectRefusal(
    staged((tables) => {
      at(tables, 'document', 0)['source_path'] = path;
    }),
    'media_binding',
  );
});

it('refuses a missing pending media file', () => {
  const input = copied(baseline());
  rmSync(join(input.snapshot.filesRoot, 'docs/a/.pending'));

  expectRefusal(input, 'missing_file');
});

it('refuses corrupt media bytes even with unchanged size and mode', () => {
  const input = copied(baseline());
  const media = join(input.snapshot.filesRoot, 'docs/b/attachment');
  const bytes = readFileSync(media);
  bytes[0] = (bytes[0] ?? 0) ^ 1;
  writeFileSync(media, bytes);

  expectRefusal(input, 'source_checksum');
});

it('refuses a missing sealed SQLite WAL', () => {
  const input = copied(baseline());
  rmSync(join(input.snapshot.filesRoot, 'private/max.connector_ledger/14/main.sqlite-wal'));

  expectRefusal(input, 'missing_file');
});

it('refuses a symlinked directory and a hardlinked file despite matching bytes', () => {
  const source = baseline();
  const a = copied(source);
  const b = copied(source);
  const directory = 'docs/a';
  const file = 'docs/b/attachment';
  rmSync(join(a.snapshot.filesRoot, directory), { recursive: true });
  symlinkSync(join(source.snapshot.filesRoot, directory), join(a.snapshot.filesRoot, directory));
  rmSync(join(b.snapshot.filesRoot, file));
  linkSync(join(b.snapshot.filesRoot, 'docs/a/.pending'), join(b.snapshot.filesRoot, file));

  expectRefusal(a, 'unsafe_file');
  expectRefusal(b, 'unsafe_file');
});
