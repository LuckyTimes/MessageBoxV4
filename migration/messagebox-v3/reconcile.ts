import { isDeepStrictEqual } from 'node:util';

import { isRecord, sha256 } from './backup-manifest.js';
import type { SnapshotBody, SnapshotFile } from './backup-manifest.js';
import { documentEvidence, mediaFacts, mediaIssue, sameCheckpoint } from './paths.js';

const columns = {
  company: 'id tenant_id',
  member: 'id tenant_id role enabled owner_grant usable_local_credential group_id',
  account: 'id target_id tenant_id provider connector native_lineage can_register',
  dialog: 'id tenant_id account_id assigned_id current_group_id acl_revision send_policy',
  message: 'id dialog_id tenant_id history_group_id deleted',
  document: 'id message_id tenant_id source_path status expires_at retries',
  delivery:
    'account_id boundary snapshot_id generation durable checkpoint ack cursor provider_key outcome',
} as const;

export type Entity = keyof typeof columns;
type Row = Readonly<Record<string, string | null>>;
type Tables = Record<Entity, ReadonlyMap<string, Row>>;
type Sequence = readonly [value: string, isCalled: boolean];
interface Graph {
  readonly tables: Tables;
  readonly eventSeq: Sequence;
  readonly release: string;
}

export const entities = Object.keys(columns).filter(isEntity);

function isEntity(key: string): key is Entity {
  return Object.hasOwn(columns, key);
}

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const integer = /^(0|[1-9][0-9]*)$/;
const timestamp = /^\d{4}-\d\d-\d\d \d\d:\d\d:\d\d(?:\.\d{1,6})?[+-]\d\d(?::\d\d)?$/;
const booleanFields = new Set([
  'enabled',
  'owner_grant',
  'usable_local_credential',
  'can_register',
  'deleted',
]);
const intFields = new Set([
  'acl_revision',
  'retries',
  'generation',
  'durable',
  'checkpoint',
  'ack',
]);

function validField(key: string, value: unknown): value is Row[string] {
  if (value === null) return key === 'group_id' || key === 'history_group_id';
  if (typeof value !== 'string' || value.length === 0) return false;
  if (key === 'expires_at') return timestamp.test(value);
  if (booleanFields.has(key)) return /^[tf]$/.test(value);
  if (intFields.has(key)) return integer.test(value);
  return key === 'snapshot_id' || !isIdentityField(key) || uuid.test(value);
}

function isIdentityField(key: string): boolean {
  return key === 'id' || (key !== 'snapshot_id' && key.endsWith('_id'));
}

function readRow(value: unknown, keys: readonly string[]): Row | undefined {
  if (!isRecord(value) || Object.keys(value).length !== keys.length) return undefined;
  const row: Record<string, Row[string]> = {};
  for (const key of keys) {
    const field = value[key];
    if (!validField(key, field)) return undefined;
    row[key] = field;
  }
  return row;
}

function readTable(
  entity: Entity,
  input: unknown,
): Map<string, Row> | 'ambiguous_map' | 'graph_format' {
  if (!Array.isArray(input)) return 'graph_format';
  const rows = new Map<string, Row>();
  const keys = columns[entity].split(' ');
  for (const item of input) {
    const row = readRow(item, keys);
    const id = row?.[entity === 'delivery' ? 'account_id' : 'id'];
    if (!row || !id) return 'graph_format';
    if (rows.has(id)) return 'ambiguous_map';
    rows.set(id, row);
  }
  return new Map([...rows].sort(([a], [b]) => (a < b ? -1 : a === b ? 0 : 1)));
}

export function readGraph(input: unknown): Graph | 'ambiguous_map' | 'graph_format' {
  if (!isRecord(input) || Object.keys(input).length !== 3) return 'graph_format';
  const { tables, eventSeq, release } = input;
  if (!isRecord(tables) || Object.keys(tables).length !== entities.length) return 'graph_format';
  if (typeof release !== 'string' || !integer.test(release)) return 'graph_format';
  const sequence = readSequence(eventSeq);
  if (!sequence) return 'graph_format';
  const result: Tables = {
    company: new Map(),
    member: new Map(),
    account: new Map(),
    dialog: new Map(),
    message: new Map(),
    document: new Map(),
    delivery: new Map(),
  };
  for (const entity of entities) {
    const rows = readTable(entity, tables[entity]);
    if (typeof rows === 'string') return rows;
    result[entity] = rows;
  }
  return { tables: result, eventSeq: sequence, release };
}

function readSequence(value: unknown): Sequence | undefined {
  if (!Array.isArray(value) || value.length !== 2) return undefined;
  const seq: unknown = value[0];
  const isCalled: unknown = value[1];
  if (typeof seq === 'string' && integer.test(seq) && typeof isCalled === 'boolean')
    return [seq, isCalled];
  return undefined;
}

function related(table: ReadonlyMap<string, Row>, id: Row[string] | undefined): Row | undefined {
  return id ? table.get(id) : undefined;
}

function validTenantRelations(tables: Tables): boolean {
  const refs = [
    ['member', 'company', 'tenant_id'],
    ['account', 'company', 'tenant_id'],
    ['dialog', 'account', 'account_id'],
    ['dialog', 'member', 'assigned_id'],
    ['message', 'dialog', 'dialog_id'],
    ['document', 'message', 'message_id'],
  ] as const;
  return refs.every(([source, target, field]) =>
    [...tables[source].values()].every(
      (row) => row['tenant_id'] === related(tables[target], row[field])?.['tenant_id'],
    ),
  );
}

function validGroupScopes(tables: Tables): boolean {
  const owners = new Map<string, string | null | undefined>();
  const refs = [
    [tables.member, 'group_id'],
    [tables.dialog, 'current_group_id'],
    [tables.message, 'history_group_id'],
  ] as const;
  for (const [rows, field] of refs) {
    for (const row of rows.values()) {
      const group = row[field];
      if (!group) continue;
      if (owners.has(group) && owners.get(group) !== row['tenant_id']) return false;
      owners.set(group, row['tenant_id']);
    }
  }
  return true;
}

function accountIssue(
  tables: Tables,
  body: SnapshotBody,
): 'account_binding' | 'account_checkpoint' | 'ambiguous_map' | undefined {
  const keys = new Set<Row[string] | undefined>();
  for (const { tenant, provider, connector, id, targetId, nativeLineage, sql } of body.accounts) {
    const row = tables.account.get(id);
    const actual = row && [
      row['tenant_id'],
      row['provider'],
      row['connector'],
      row['target_id'],
      row['native_lineage'],
      row['can_register'],
    ];
    if (!isDeepStrictEqual(actual, [tenant[0], provider, connector, targetId, nativeLineage, 'f']))
      return 'account_binding';
    const delivery = tables.delivery.get(id);
    if (!delivery || !sameCheckpoint(delivery, sql)) return 'account_checkpoint';
    const key = delivery['provider_key'];
    if (keys.has(key)) return 'ambiguous_map';
    keys.add(key);
  }
  return undefined;
}

export function graphIssue({ tables }: Graph, body: SnapshotBody): string | undefined {
  if (!entities.every((entity) => tables[entity].size === body.source.sqlCounts[entity]))
    return 'source_counts';
  if (
    !body.tenants.every(
      ([company, tenant]) => tables.company.get(company)?.['tenant_id'] === tenant,
    )
  ) {
    return 'tenant_binding';
  }
  if (!validTenantRelations(tables)) return 'foreign_relation';
  if (!validGroupScopes(tables)) return 'ambiguous_map';
  if (tables.delivery.size !== body.accounts.length) return 'account_checkpoint';
  return accountIssue(tables, body) ?? mediaIssue(tables.document.values(), tables.message, body);
}

export type FieldMap = Readonly<Record<string, string>>;

const carrier = {
  company: 'owner_carrier_unproven',
  member: 'owner_carrier_unproven',
  account: 'account_carrier_unproven',
  dialog: 'conversation_carrier_unproven',
  message: 'history_carrier_unproven',
  document: 'media_carrier_unproven',
  delivery: 'delivery_carrier_unproven',
} as const;

export type QuarantineCode =
  | (typeof carrier)[Entity]
  | 'suppression_carrier_unproven'
  | 'pending_media'
  | 'unresolved_delivery'
  | 'delivery_state_unproven';

function quarantine(entity: Entity, row: Row): QuarantineCode[] {
  if (entity === 'message' && row['deleted'] === 't') return ['suppression_carrier_unproven'];
  if (entity === 'document' && row['status'] === 'pending')
    return [carrier.document, 'pending_media'];
  if (entity === 'delivery') return [carrier.delivery, ...deliveryQuarantine(row['outcome'])];
  return [carrier[entity]];
}

function deliveryQuarantine(outcome: Row[string] | undefined): QuarantineCode[] {
  switch (outcome) {
    case 'confirmed':
      return [];
    case 'queued':
    case 'sending':
    case 'unknown':
      return ['unresolved_delivery'];
    default:
      return ['delivery_state_unproven'];
  }
}

function accountOf(entity: Entity, row: Row, tables: Tables): Row[string] | undefined {
  if (entity === 'account') return row['id'];
  if (entity === 'dialog' || entity === 'delivery') return row['account_id'];
  const message = entity === 'document' ? related(tables.message, row['message_id']) : row;
  return related(tables.dialog, message?.['dialog_id'])?.['account_id'];
}

function projectedFields(
  row: Row,
  fields: FieldMap,
  isSuppressed: boolean,
): Readonly<Record<string, Row[string] | boolean>> {
  const projection: Record<string, Row[string] | boolean> = {};
  if (isSuppressed) return projection;
  for (const [target, source] of Object.entries(fields)) {
    const value = row[source];
    if (value !== undefined) projection[target] = source === 'enabled' ? value === 't' : value;
  }
  return projection;
}

export interface Projection {
  readonly entity: Entity;
  readonly tenantId: string | null;
  readonly accountId: string | null;
  readonly ids: readonly string[];
  readonly count: number;
  readonly sha256: string;
  readonly approvedSha256: string;
  readonly quarantine: Readonly<Partial<Record<QuarantineCode, number>>>;
}

export function projectEntity(
  entity: Entity,
  graph: Graph,
  fields: FieldMap,
  body: SnapshotBody,
): Projection[] {
  const { tables } = graph;
  const media = documentEvidence(body);
  const groups = Map.groupBy(tables[entity], ([, row]) => {
    const account = accountOf(entity, row, tables);
    const tenant = row['tenant_id'] ?? related(tables.account, account)?.['tenant_id'];
    return JSON.stringify([tenant ?? null, account ?? null]);
  });
  return [...groups.values()].map((rows) => summarize(entity, rows, fields, { tables, media }));
}

interface ProjectionContext {
  readonly tables: Tables;
  readonly media: ReadonlyMap<string, SnapshotFile>;
}

function summarize(
  entity: Entity,
  rows: readonly (readonly [string, Row])[],
  fields: FieldMap,
  { tables, media }: ProjectionContext,
): Projection {
  const quarantineCounts: Partial<Record<QuarantineCode, number>> = {};
  const evidence = rows.map(([, row]) => {
    for (const code of quarantine(entity, row))
      quarantineCounts[code] = (quarantineCounts[code] ?? 0) + 1;
    const approved = projectedFields(row, fields, row['deleted'] === 't');
    const file = entity === 'document' ? mediaFacts(media, row['source_path']) : null;
    return { row, approved, file };
  });
  const first = rows[0]?.[1] ?? {};
  const accountId = accountOf(entity, first, tables) ?? null;
  return {
    entity,
    tenantId: first['tenant_id'] ?? related(tables.account, accountId)?.['tenant_id'] ?? null,
    accountId,
    ids: rows.map(([id]) => id),
    count: rows.length,
    sha256: sha256(JSON.stringify(evidence)),
    approvedSha256: sha256(JSON.stringify(evidence.map(({ approved }) => approved))),
    quarantine: quarantineCounts,
  };
}
