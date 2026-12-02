import { isDeepStrictEqual, TextDecoder } from 'node:util';

import { decodeManifest, inventoryPins, isRecord, sha256 } from './backup-manifest.js';
import type { SnapshotBody } from './backup-manifest.js';
import { ImportJournalError, runFixtureJournal } from './import-journal.js';
import type { FixtureJournalAction, FixtureJournalResult } from './import-journal.js';
import { isSnapshot, observeSnapshotFiles } from './paths.js';
import { preflight } from './preflight.js';
import { entities, graphIssue, projectEntity, readGraph } from './reconcile.js';
import type { Entity, FieldMap, Projection } from './reconcile.js';

interface TargetPin {
  readonly id: string;
  readonly schemaSha256: string;
  readonly logicalSha256: string;
  readonly probesSha256: string;
  readonly readySha256: string;
}

export interface DryRunInput {
  readonly admitted: {
    readonly manifestSha256: string;
    readonly graphSha256: string;
    readonly target: TargetPin;
  };
  readonly snapshot: {
    readonly manifest: Uint8Array;
    readonly schema: Uint8Array;
    readonly graph: Uint8Array;
    readonly filesRoot: string;
  };
  readonly metadata: {
    readonly mapping: Uint8Array;
    readonly providerState: Uint8Array;
    readonly targetSchema: Uint8Array;
  };
  readonly target: {
    readonly kind: string;
    readonly id: string;
    readonly schema: Uint8Array;
    readonly logical: Uint8Array;
    readonly probes: Uint8Array;
    readonly ready: Uint8Array;
  };
}

interface Step {
  readonly entity: Entity;
  readonly phase: string;
  readonly mappingRows: readonly string[];
  readonly requires: readonly string[];
}
interface Plan {
  readonly order: readonly Step[];
  readonly projections: readonly Projection[];
  readonly projectionSha256: string;
  readonly rows: number;
  readonly eventSeq: readonly [value: string, isCalled: boolean];
  readonly sourceFiles: number;
  readonly sourceBytes: number;
  readonly sourceUnits: number;
  readonly pins: {
    readonly manifestSha256: string;
    readonly graphSha256: string;
    readonly sourceSchemaSha256: string;
    readonly mappingSha256: string;
    readonly providerManifestSha256: string;
    readonly targetSchemaSha256: string;
    readonly restore: TargetPin;
  };
}

type DryRunResult = { readonly readyForImport: false; readonly activationAllowed: false } & (
  | { readonly status: 'FAIL'; readonly diagnostics: readonly { readonly code: string }[] }
  | { readonly status: 'BLOCKED'; readonly plan: Plan }
);

const closed = { readyForImport: false, activationAllowed: false } as const;

function fail(code: string): DryRunResult {
  return { ...closed, status: 'FAIL', diagnostics: [{ code }] };
}

function parse(bytes: Uint8Array): unknown {
  try {
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch (error) {
    if (error instanceof SyntaxError || error instanceof TypeError) return undefined;
    throw error;
  }
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function readSnapshot(input: DryRunInput): SnapshotBody | string {
  const { snapshot, admitted } = input;
  if (sha256(snapshot.manifest) !== admitted.manifestSha256) return 'snapshot_drift';
  const decoded = decodeManifest(snapshot.manifest);
  if (decoded.status === 'invalid') return decoded.code;
  if (!isDeepStrictEqual(decoded.pins, inventoryPins)) return 'inventory_revision';
  if (!isSnapshot(decoded.body)) return 'manifest_format';
  if (sha256(snapshot.schema) !== decoded.body.source.schemaSha256) return 'source_schema_drift';
  if (sha256(snapshot.graph) !== admitted.graphSha256) return 'source_graph_drift';
  return decoded.body;
}

function targetMatches({ target, admitted }: DryRunInput, body: SnapshotBody): boolean {
  const pin = admitted.target;
  if (target.kind !== 'synthetic' || !/^synthetic-[a-z0-9-]+$/.test(target.id)) return false;
  if (target.id !== pin.id || target.id === body.source.installation) return false;
  const observed = [target.schema, target.logical, target.probes, target.ready].map(sha256);
  const expected = [pin.schemaSha256, pin.logicalSha256, pin.probesSha256, pin.readySha256];
  if (!isDeepStrictEqual(observed, expected)) return false;
  // MB4-092 binds the accepted source and MB4-091's sealed published-01 restore receipt.
  if (pin.id === 'synthetic-mb4-091-052-published-01') {
    const evidence = [admitted.manifestSha256, admitted.graphSha256, pin.id, ...observed];
    const digest = sha256(JSON.stringify(evidence));
    return digest === '0ca43e22541518821ba9e1fabbd103ff989ff295d92954df220a45d58078159d';
  }
  return (
    pin.schemaSha256 === body.source.schemaSha256 &&
    Buffer.from(target.ready).equals(Buffer.from('verified\n'))
  );
}

const adapters = {
  company: { rows: ['company'], refs: [], fields: ['id'] },
  member: {
    rows: ['app_user'],
    refs: ['company', 'work_group'],
    fields: ['id', 'company_id', 'enabled'],
  },
  account: {
    rows: ['account'],
    refs: ['company', 'connector_config'],
    fields: ['id', 'company_id'],
  },
  dialog: { rows: ['conversation'], refs: ['member', 'work_group'], fields: [] },
  message: {
    rows: ['message'],
    refs: ['dialog', 'work_group'],
    fields: ['id', 'company_id', 'history_group_id'],
  },
  document: { rows: ['attachment', 'files:documents'], refs: ['message'], fields: [] },
  delivery: {
    rows: ['send_attempt', 'command', 'outbox', 'connector_event', 'connector_cursor'],
    refs: ['account'],
    fields: [],
  },
} as const;

interface Mapping {
  readonly order: readonly string[];
  readonly rows: ReadonlyMap<string, Record<string, unknown>>;
}

function loadMapping({ metadata }: DryRunInput): Mapping | string {
  if (sha256(metadata.mapping) !== inventoryPins.mapping.sha256) return 'mapping_drift';
  if (sha256(metadata.providerState) !== inventoryPins.stateInventory.sha256)
    return 'provider_manifest_drift';
  if (sha256(metadata.targetSchema) !== inventoryPins.targetSnapshotSha256)
    return 'target_schema_drift';
  const mapping = parse(metadata.mapping);
  const providers = parse(metadata.providerState);
  if (
    !isRecord(providers) ||
    providers['readyForImport'] !== false ||
    providers['activationAllowed'] !== false
  ) {
    return 'provider_gate';
  }
  if (!isRecord(mapping) || mapping['readyForImport'] !== false) return 'mapping_gate';
  return indexMapping(mapping);
}

function indexMapping(mapping: Record<string, unknown>): Mapping | string {
  const { order, mappings } = mapping;
  if (!Array.isArray(order) || !Array.isArray(mappings)) return 'mapping_format';
  const phases = indexPhases(order);
  if (!phases) return 'mapping_format';
  const rows = new Map<string, Record<string, unknown>>();
  for (const row of mappings) {
    if (!isRecord(row) || typeof row['id'] !== 'string' || rows.has(row['id']))
      return 'ambiguous_map';
    rows.set(row['id'], row);
  }
  return { order: phases, rows };
}

function indexPhases(order: readonly unknown[]): string[] | undefined {
  const phases: string[] = [];
  for (const phase of order) {
    if (!isRecord(phase) || phase['id'] !== 'P' + String(phases.length)) return undefined;
    if (!isDeepStrictEqual(phase['after'], phases.slice(-1))) return undefined;
    phases.push(phase['id']);
  }
  return phases;
}

function mappingFields(
  row: Record<string, unknown> | undefined,
  allowed: readonly string[],
): FieldMap | undefined {
  const fields = row?.['fields'];
  if (!Array.isArray(fields)) return undefined;
  const result: Record<string, string> = {};
  for (const name of allowed) {
    const field: unknown = fields.find(
      (candidate) => isRecord(candidate) && candidate['source'] === name,
    );
    if (!isRecord(field) || field['disposition'] !== 'static_projection') return undefined;
    const targets = field['target'];
    if (!strings(targets) || targets.length === 0) return undefined;
    for (const target of targets) result[target] = name === 'company_id' ? 'tenant_id' : name;
  }
  return result;
}

function prepareSteps(mapping: Mapping): { step: Step; fields: FieldMap }[] | undefined {
  const steps: { step: Step; fields: FieldMap }[] = [];
  for (const entity of entities) {
    const { rows: mappingRows, refs, fields: allowed } = adapters[entity];
    const [primary] = mappingRows;
    const row = mapping.rows.get(primary);
    const phase = row?.['phase'];
    if (typeof phase !== 'string' || !mapping.order.includes(phase)) return undefined;
    const dependencies = new Set<string>(refs);
    for (const id of mappingRows) {
      const depends = mapping.rows.get(id)?.['dependsOn'];
      if (!strings(depends) || !depends.every((dependency) => mapping.rows.has(dependency)))
        return undefined;
      depends.forEach((dependency) => dependencies.add(dependency));
    }
    const fields = mappingFields(row, allowed);
    if (!fields) return undefined;
    steps.push({
      step: { entity, phase, mappingRows, requires: [...dependencies].sort() },
      fields,
    });
  }
  return steps.sort(
    (a, b) => mapping.order.indexOf(a.step.phase) - mapping.order.indexOf(b.step.phase),
  );
}

export function dryRunImport(input: DryRunInput): DryRunResult {
  const mapping = loadMapping(input);
  if (typeof mapping === 'string') return fail(mapping);
  const body = readSnapshot(input);
  if (typeof body === 'string') return fail(body);
  if (!targetMatches(input, body)) return fail('target_identity');
  const observed = observeSnapshotFiles(input.snapshot.filesRoot, body);
  if ('issue' in observed) return fail(observed.issue);
  const checked = preflight({
    kind: 'synthetic',
    expected: body,
    manifest: input.snapshot.manifest,
    files: observed.files,
  });
  if (checked.status !== 'PASS')
    return { ...closed, status: 'FAIL', diagnostics: checked.diagnostics };
  const graphBytes = input.snapshot.graph;
  const decodedGraph = parse(graphBytes);
  if (JSON.stringify(decodedGraph) !== Buffer.from(graphBytes).toString('utf8'))
    return fail('graph_format');
  const graph = readGraph(decodedGraph);
  if (typeof graph === 'string') return fail(graph);
  const issue = graphIssue(graph, body);
  if (issue) return fail(issue);
  const steps = prepareSteps(mapping);
  if (!steps) return fail('mapping_format');
  const projections = steps.flatMap(({ step, fields }) =>
    projectEntity(step.entity, graph, fields, body),
  );
  const order = steps.map(({ step }) => step);
  return {
    ...closed,
    status: 'BLOCKED',
    plan: {
      order,
      projections,
      projectionSha256: sha256(JSON.stringify([order, projections, graph.eventSeq, graph.release])),
      eventSeq: graph.eventSeq,
      rows: projections.reduce((sum, item) => sum + item.count, 0),
      sourceFiles: observed.files.length,
      sourceBytes: observed.files.reduce((sum, item) => sum + item.bytes.length, 0),
      sourceUnits: checked.checkedUnits,
      pins: planPins(input, body),
    },
  };
}

function planPins({ admitted }: DryRunInput, body: SnapshotBody): Plan['pins'] {
  return {
    manifestSha256: admitted.manifestSha256,
    graphSha256: admitted.graphSha256,
    sourceSchemaSha256: body.source.schemaSha256,
    mappingSha256: inventoryPins.mapping.sha256,
    providerManifestSha256: inventoryPins.stateInventory.sha256,
    targetSchemaSha256: inventoryPins.targetSnapshotSha256,
    restore: admitted.target,
  };
}

export async function runSyntheticImportJournal(
  input: DryRunInput,
  action: FixtureJournalAction,
): Promise<FixtureJournalResult & typeof closed> {
  const result = dryRunImport(input);
  if (result.status === 'FAIL')
    throw new ImportJournalError(result.diagnostics[0]?.code ?? 'fixture_invalid');
  const { pins, projectionSha256, projections } = result.plan;
  const bindingSha256 = sha256(JSON.stringify([1, pins, projectionSha256]));
  const batches = projections.map((item, cursor) => ({
    batchSha256: sha256(JSON.stringify([bindingSha256, cursor])),
    reconciliationSha256: sha256(JSON.stringify(item)),
    rows: item.count,
  }));
  return { ...closed, ...(await runFixtureJournal(action, { bindingSha256, batches })) };
}
