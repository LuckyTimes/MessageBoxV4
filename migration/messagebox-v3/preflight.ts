import type { Buffer } from 'node:buffer';
import { isDeepStrictEqual } from 'node:util';

import {
  decodeManifest,
  hasCanonicalScopes,
  hasUniquePaths,
  inventoryPins,
  isClosedSqlite,
  isRecord,
  isWalSnapshot,
  requiredStoreKeys,
  sha256,
  supportedMethod,
} from './backup-manifest.js';
import type { Account, SnapshotBody, SnapshotUnit, StoreKey } from './backup-manifest.js';

export interface ObservedFile {
  readonly path: string;
  readonly kind: 'regular' | 'symlink';
  readonly links: number;
  readonly uid: number;
  readonly gid: number;
  readonly mode: number;
  readonly bytes: Buffer;
}

export type PreflightInput =
  | { readonly kind: 'real-source' }
  | {
      readonly kind: 'synthetic';
      readonly expected: SnapshotBody;
      readonly manifest: Uint8Array;
      readonly files: readonly ObservedFile[];
    };

type Code =
  | 'manifest_format'
  | 'body_checksum'
  | 'inventory_revision'
  | 'source_schema_or_version'
  | 'snapshot_boundary'
  | 'canonical_scope_or_registry'
  | 'account_checkpoint'
  | 'required_units'
  | 'unit_evidence'
  | 'unsafe_file'
  | 'missing_file'
  | 'source_checksum'
  | 'sqlite_protocol';

interface Diagnostic {
  readonly code: Code;
  readonly index?: number;
  readonly store?: StoreKey[2];
}

const externalGates = {
  realSource: {
    status: 'BLOCKED',
    reasons: ['SOURCE_METADATA_UNKNOWN', '042', '061', '062', '065'],
  },
  isolatedRestore: { status: 'BLOCKED', reasons: ['MILESTONE_B_RESTORE_RUNNER'] },
  live: { status: 'SKIP', reasons: ['OWNER_GATE'] },
} as const;

interface PreflightResult {
  readonly status: 'PASS' | 'FAIL' | 'BLOCKED';
  readonly checkedUnits: number;
  readonly diagnostics: readonly Diagnostic[];
  readonly gates: typeof externalGates;
}

function hasSourceEvidence({ source, tenants, accounts }: SnapshotBody): boolean {
  const counts = Object.values(source.sqlCounts);
  return (
    source.installation.startsWith('synthetic-') &&
    source.release.length > 0 &&
    /^[0-9a-f]{64}$/.test(source.schemaSha256) &&
    Object.values(source.versions).every((version) => version.length > 0) &&
    source.sqlCounts['company'] === tenants.length &&
    source.sqlCounts['account'] === accounts.length &&
    counts.every((count) => Number.isSafeInteger(count) && count >= 0)
  );
}

function hasBoundary(body: SnapshotBody): boolean {
  const { id, snapshot, sql, files, providers, writersQuiesced } = body.boundary;
  return (
    Boolean(id && snapshot) && writersQuiesced && id === sql && id === files && id === providers
  );
}

function hasRegistryOwner(account: Account): boolean {
  return (
    isDeepStrictEqual(account.tenant, account.registryTenant) &&
    account.connector === account.registryConnector &&
    account.nativeLineage.length > 0
  );
}

function hasCheckpoint(account: Account, boundary: SnapshotBody['boundary']): boolean {
  const { sql, providerState } = account;
  const { generation, durable, checkpoint, ack, cursor } = sql;
  return (
    sql.boundary === boundary.id &&
    sql.snapshot === boundary.snapshot &&
    [generation, durable, checkpoint, ack].every(
      (value) => Number.isSafeInteger(value) && value >= 0,
    ) &&
    generation > 0 &&
    ack <= checkpoint &&
    checkpoint <= durable &&
    cursor.length > 0 &&
    isDeepStrictEqual(sql, providerState)
  );
}

function checkAccounts(
  body: Record<string, unknown>,
  expected: SnapshotBody,
  diagnostics: Diagnostic[],
): void {
  const { accounts, tenants, boundary } = expected;
  const observed = body['accounts'];
  if (
    !hasCanonicalScopes(expected) ||
    !isDeepStrictEqual(body['tenants'], tenants) ||
    !Array.isArray(observed) ||
    observed.length !== accounts.length
  ) {
    diagnostics.push({ code: 'canonical_scope_or_registry' });
    return;
  }
  accounts.forEach((account, index) => {
    const actual: unknown = observed[index];
    for (const code of accountIssues(actual, account, boundary)) diagnostics.push({ code, index });
  });
}

function accountIssues(
  actual: unknown,
  account: Account,
  boundary: SnapshotBody['boundary'],
): Code[] {
  if (!isRecord(actual)) return ['canonical_scope_or_registry'];
  const { sql, providerState, ...identity } = account;
  const { sql: actualSql, providerState: actualProvider, ...actualIdentity } = actual;
  const issues: Code[] = [];
  if (!hasRegistryOwner(account) || !isDeepStrictEqual(actualIdentity, identity)) {
    issues.push('canonical_scope_or_registry');
  }
  if (
    !hasCheckpoint(account, boundary) ||
    !isDeepStrictEqual([actualSql, actualProvider], [sql, providerState])
  ) {
    issues.push('account_checkpoint');
  }
  return issues;
}

function safePath(path: string): boolean {
  return path.split('/').every((part) => /^[a-z0-9._-]+$/.test(part) && !part.endsWith('.'));
}

function checkFile(
  file: SnapshotUnit['files'][number],
  observed: ObservedFile | undefined,
  tenants: ReadonlySet<string>,
  isDocuments: boolean,
): Code | undefined {
  const ownership = isDocuments
    ? file.tenant !== null && tenants.has(file.tenant)
    : file.tenant === null;
  if (!safePath(file.path) || !ownership || file.mode !== 0o600) return 'unsafe_file';
  if (!observed) return 'missing_file';
  if (
    !isDeepStrictEqual(
      [observed.kind, observed.links, observed.uid, observed.gid, observed.mode],
      ['regular', 1, file.uid, file.gid, file.mode],
    )
  )
    return 'unsafe_file';
  if (observed.bytes.length !== file.size || sha256(observed.bytes) !== file.sha256) {
    return 'source_checksum';
  }
  return undefined;
}

function checkSqlite(unit: SnapshotUnit, files: ReadonlyMap<string, ObservedFile>): boolean {
  const [main, wal] = unit.files;
  if (!main) return false;
  const mainFile = files.get(main.path);
  if (!mainFile) return false;
  if (unit.method === 'closed') return unit.files.length === 1 && isClosedSqlite(mainFile.bytes);

  if (!wal || unit.files.length !== 2 || wal.path !== main.path + '-wal') return false;
  const walFile = files.get(wal.path);
  return walFile !== undefined && isWalSnapshot(mainFile.bytes, walFile.bytes);
}

interface UnitContext {
  readonly boundary: SnapshotBody['boundary'];
  readonly files: ReadonlyMap<string, ObservedFile>;
  readonly tenants: ReadonlySet<string>;
  readonly privateDigests: ReadonlySet<string>;
}

function checkUnit(unit: SnapshotUnit, actual: unknown, context: UnitContext): Code | undefined {
  if (!isRecord(actual) || !isDeepStrictEqual(actual['key'], unit.key)) return 'required_units';
  const boundary = [context.boundary.id, context.boundary.snapshot];
  if (
    !isDeepStrictEqual([unit.boundary, unit.snapshot], boundary) ||
    !isDeepStrictEqual([actual['boundary'], actual['snapshot']], boundary)
  ) {
    return 'snapshot_boundary';
  }
  if (!supportedMethod(unit) || actual['method'] !== unit.method) return 'sqlite_protocol';
  if (!isDeepStrictEqual(actual, unit)) return 'unit_evidence';
  return checkUnitFiles(unit, context);
}

function checkUnitFiles(unit: SnapshotUnit, context: UnitContext): Code | undefined {
  const isDocuments = unit.key[2] === 'shared.documents';
  for (const file of unit.files) {
    if (isDocuments && context.privateDigests.has(file.sha256)) return 'unsafe_file';
    const error = checkFile(file, context.files.get(file.path), context.tenants, isDocuments);
    if (error) return error;
  }
  if ((unit.method === 'closed' || unit.method === 'wal') && !checkSqlite(unit, context.files)) {
    return 'sqlite_protocol';
  }
  return undefined;
}

function hasRequiredUnits(expected: SnapshotBody): boolean {
  const keys = requiredStoreKeys(expected);
  const actual = new Set(expected.units.map(({ key }) => JSON.stringify(key)));
  return (
    actual.size === expected.units.length &&
    actual.size === keys.size &&
    [...actual].every((key) => keys.has(key))
  );
}

function checkUnits(
  actual: unknown,
  expected: SnapshotBody,
  files: readonly ObservedFile[],
  diagnostics: Diagnostic[],
): number {
  const { units } = expected;
  if (!Array.isArray(actual) || actual.length !== units.length || !hasRequiredUnits(expected)) {
    diagnostics.push({ code: 'required_units' });
    return 0;
  }
  const paths = units.flatMap((unit) => unit.files.map(({ path }) => path));
  const inputPaths = files.map(({ path }) => path);
  if (
    !hasUniquePaths(paths) ||
    !hasUniquePaths(inputPaths) ||
    inputPaths.some((path) => !paths.includes(path))
  ) {
    diagnostics.push({ code: 'unsafe_file' });
    return 0;
  }
  const context = {
    boundary: expected.boundary,
    files: new Map(files.map((file) => [file.path, file])),
    tenants: new Set(expected.tenants.map(([, tenant]) => tenant)),
    privateDigests: new Set(
      units
        .filter(({ key }) => key[2] !== 'shared.documents')
        .flatMap((unit) => unit.files.map(({ sha256: digest }) => digest)),
    ),
  };
  let checked = 0;
  for (const [index, unit] of units.entries()) {
    const error = checkUnit(unit, actual[index], context);
    if (error) diagnostics.push({ code: error, index, store: unit.key[2] });
    else checked += 1;
  }
  return checked;
}

function checkMetadata(
  pins: unknown,
  body: Record<string, unknown>,
  expected: SnapshotBody,
): Diagnostic[] {
  const diagnostics: Diagnostic[] = [];
  if (body['scope'] !== expected.scope || Object.keys(body).length !== 6) {
    diagnostics.push({ code: 'manifest_format' });
  }
  if (!isDeepStrictEqual(pins, inventoryPins)) diagnostics.push({ code: 'inventory_revision' });
  if (!hasSourceEvidence(expected) || !isDeepStrictEqual(body['source'], expected.source)) {
    diagnostics.push({ code: 'source_schema_or_version' });
  }
  if (!hasBoundary(expected) || !isDeepStrictEqual(body['boundary'], expected.boundary)) {
    diagnostics.push({ code: 'snapshot_boundary' });
  }
  return diagnostics;
}

function result(
  status: PreflightResult['status'],
  checkedUnits: number,
  diagnostics: readonly Diagnostic[],
): PreflightResult {
  return { status, checkedUnits, diagnostics, gates: externalGates };
}

export function preflight(input: PreflightInput): PreflightResult {
  if (input.kind === 'real-source') return result('BLOCKED', 0, []);
  const { expected, files, manifest } = input;
  const decoded = decodeManifest(manifest);
  if (decoded.status === 'invalid') return result('FAIL', 0, [{ code: decoded.code }]);

  const { pins, body } = decoded;
  const diagnostics = checkMetadata(pins, body, expected);
  checkAccounts(body, expected, diagnostics);
  const checkedUnits = checkUnits(body['units'], expected, files, diagnostics);
  return result(diagnostics.length === 0 ? 'PASS' : 'FAIL', checkedUnits, diagnostics);
}
