import type { Buffer } from 'node:buffer';
import { isDeepStrictEqual as equal } from 'node:util';

import * as backup from './backup-manifest.js';
import type { Account, SnapshotBody, SnapshotUnit, StoreKey } from './backup-manifest.js';

export interface ObservedFile extends Pick<backup.SnapshotFile, 'path' | 'uid' | 'gid' | 'mode'> {
  readonly kind: 'regular' | 'symlink';
  readonly links: number;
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
    equal(account.tenant, account.registryTenant) &&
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
    equal(sql, providerState)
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
    !backup.hasCanonicalScopes(expected) ||
    !equal(body['tenants'], tenants) ||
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
  if (!backup.isRecord(actual)) return ['canonical_scope_or_registry'];
  const { sql, providerState, ...identity } = account;
  const { sql: actualSql, providerState: actualProvider, ...actualIdentity } = actual;
  const issues: Code[] = [];
  if (!hasRegistryOwner(account) || !equal(actualIdentity, identity)) {
    issues.push('canonical_scope_or_registry');
  }
  const linked = equal([actualSql, actualProvider], [sql, providerState]);
  if (!hasCheckpoint(account, boundary) || !linked) {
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
    !equal(
      [observed.kind, observed.links, observed.uid, observed.gid, observed.mode],
      ['regular', 1, file.uid, file.gid, file.mode],
    )
  )
    return 'unsafe_file';
  if (observed.bytes.length !== file.size || backup.sha256(observed.bytes) !== file.sha256) {
    return 'source_checksum';
  }
  return undefined;
}

function checkSqlite(unit: SnapshotUnit, files: ReadonlyMap<string, ObservedFile>): boolean {
  const [main, wal] = unit.files;
  if (!main) return false;
  const mainFile = files.get(main.path);
  if (!mainFile) return false;
  if (unit.method === 'closed') {
    return unit.files.length === 1 && backup.isClosedSqlite(mainFile.bytes);
  }

  if (!wal || unit.files.length !== 2 || wal.path !== main.path + '-wal') return false;
  const walFile = files.get(wal.path);
  return walFile !== undefined && backup.isWalSnapshot(mainFile.bytes, walFile.bytes);
}

interface UnitContext {
  readonly boundary: SnapshotBody['boundary'];
  readonly files: ReadonlyMap<string, ObservedFile>;
  readonly tenants: ReadonlySet<string>;
  readonly privateDigests: ReadonlySet<string>;
}

function checkUnit(unit: SnapshotUnit, actual: unknown, context: UnitContext): Code | undefined {
  if (!backup.isRecord(actual) || !equal(actual['key'], unit.key)) return 'required_units';
  const boundary = [context.boundary.id, context.boundary.snapshot];
  if (
    !equal([unit.boundary, unit.snapshot], boundary) ||
    !equal([actual['boundary'], actual['snapshot']], boundary)
  ) {
    return 'snapshot_boundary';
  }
  if (!backup.supportedMethod(unit) || actual['method'] !== unit.method) return 'sqlite_protocol';
  if (!equal(actual, unit)) return 'unit_evidence';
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
  const keys = backup.requiredStoreKeys(expected);
  const actual = new Set(expected.units.map(({ key }) => JSON.stringify(key)));
  return actual.size === expected.units.length && equal(actual, new Set(keys.keys()));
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
    !backup.hasUniquePaths(paths) ||
    !backup.hasUniquePaths(inputPaths) ||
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
  if (!equal(pins, backup.inventoryPins)) diagnostics.push({ code: 'inventory_revision' });
  if (!hasSourceEvidence(expected) || !equal(body['source'], expected.source)) {
    diagnostics.push({ code: 'source_schema_or_version' });
  }
  if (!hasBoundary(expected) || !equal(body['boundary'], expected.boundary)) {
    diagnostics.push({ code: 'snapshot_boundary' });
  }
  return diagnostics;
}

export function preflight(input: PreflightInput): PreflightResult {
  const empty = { checkedUnits: 0, diagnostics: [], gates: externalGates };
  if (input.kind === 'real-source') return { ...empty, status: 'BLOCKED' };
  const { expected, files, manifest } = input;
  const decoded = backup.decodeManifest(manifest);
  if (decoded.status === 'invalid') {
    return { ...empty, status: 'FAIL', diagnostics: [{ code: decoded.code }] };
  }
  const { pins, body } = decoded;
  const diagnostics = checkMetadata(pins, body, expected);
  checkAccounts(body, expected, diagnostics);
  const checkedUnits = checkUnits(body['units'], expected, files, diagnostics);
  const status = diagnostics.length === 0 ? 'PASS' : 'FAIL';
  return { status, checkedUnits, diagnostics, gates: externalGates };
}

// Compare the independently read S0 with R02 and the published R07, never a draft alone.
export function preflightRecovery(
  candidateId: string,
  baseline: backup.RecoveryState,
  observed: Readonly<Record<'S0' | 'S1' | 'recovered' | 'repeat', backup.RecoveryState>> | null,
  proof: Readonly<Record<string, unknown>> | null,
): 'BLOCKED' | 'MISMATCH' | 'MATCH' {
  if (!observed || !proof) return 'BLOCKED';
  const { S0, S1, recovered, repeat } = observed;
  const states = [S0, S1, recovered, repeat];
  const valid = (s: backup.RecoveryState) => backup.isRecord(s) && backup.isRecord(s.target);
  if (!states.every(valid)) return 'BLOCKED';
  const ids = [candidateId, S0.quarantine, S0.storage, S1.storage, S0.journal, S1.journal];
  if (!ids.every((id) => /^(?!0{64}$)[a-f0-9]{64}$/u.test(id))) return 'MISMATCH';
  if (!equal([S0, recovered, repeat], [baseline, S1, S1])) return 'MISMATCH';
  const frozen = (s: typeof S0) => [s.streams, s.quarantine, Object.keys(s.target).sort()];
  if (!equal(frozen(S0), frozen(S1))) return 'MISMATCH';
  if (S0.storage === S1.storage || S0.journal === S1.journal) return 'MISMATCH';

  const before = { candidateId, status: 'PASS', ...backup.recoveryHashes(baseline) };
  const after = { ...before, ...backup.recoveryHashes(S1) };
  const actual = ['candidateId', 'copies', 'S0', 'S1', 'recovered'].map((key) => proof[key]);
  const expected = [candidateId, [before, before], before, after, after];
  return equal(actual, expected) ? 'MATCH' : 'MISMATCH';
}
