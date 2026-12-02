import { isDeepStrictEqual } from 'node:util';
import {
  closeSync,
  constants,
  fstatSync,
  openSync,
  readdirSync,
  readFileSync,
  realpathSync,
} from 'node:fs';
import { isAbsolute } from 'node:path';

import { isRecord, sha256, storeClasses } from './backup-manifest.js';
import type {
  Account,
  Checkpoint,
  SnapshotBody,
  SnapshotFile,
  SnapshotUnit,
  StoreKey,
  Tenant,
} from './backup-manifest.js';
import type { ObservedFile } from './preflight.js';

type FileIssue = 'missing_file' | 'unsafe_file' | 'source_checksum';
type FileResult = { readonly files: readonly ObservedFile[] } | { readonly issue: FileIssue };

const noFollow = constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK;
const directoryFlags = noFollow | constants.O_DIRECTORY;

function descriptorPath(fd: number): string {
  return `/proc/self/fd/${fd}`;
}

function withDescriptor<T>(path: string, flags: number, read: (fd: number) => T): T {
  const fd = openSync(path, flags);
  try {
    return read(fd);
  } finally {
    closeSync(fd);
  }
}

function fileIssue(error: unknown): FileIssue {
  if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return 'missing_file';
  return 'unsafe_file';
}

function readFile(path: string, expected: SnapshotFile): ObservedFile | FileIssue {
  return withDescriptor(path, noFollow, (fd) => {
    const stat = fstatSync(fd);
    const mode = stat.mode & 0o7777;
    if (!stat.isFile() || stat.nlink !== 1 || mode !== expected.mode) return 'unsafe_file';
    if (stat.uid !== expected.uid || stat.gid !== expected.gid) return 'unsafe_file';
    if (stat.size !== expected.size) return 'source_checksum';
    const bytes = readFileSync(fd);
    if (bytes.length !== expected.size || sha256(bytes) !== expected.sha256)
      return 'source_checksum';
    return {
      path: expected.path,
      kind: 'regular',
      links: stat.nlink,
      uid: stat.uid,
      gid: stat.gid,
      mode,
      bytes,
    };
  });
}

function directoryPrefixes(paths: readonly string[]): ReadonlySet<string> {
  return new Set(
    paths.flatMap((path) => {
      const parts = path.split('/');
      return parts.slice(1).map((_, index) => parts.slice(0, index + 1).join('/'));
    }),
  );
}

interface Inventory {
  readonly manifest: ReadonlyMap<string, SnapshotFile>;
  readonly directories: ReadonlySet<string>;
  readonly observed: ObservedFile[];
}

function readDirectory(fd: number, prefix: string, inventory: Inventory): FileIssue | undefined {
  const stat = fstatSync(fd);
  if (
    (stat.mode & 0o7777) !== 0o700 ||
    stat.uid !== process.getuid?.() ||
    stat.gid !== process.getgid?.()
  ) {
    return 'unsafe_file';
  }
  const parent = descriptorPath(fd);
  for (const name of readdirSync(parent).sort()) {
    const relative = prefix + name;
    const issue = visitEntry(parent + '/' + name, relative, inventory);
    if (issue) return issue;
  }
  return undefined;
}

function visitEntry(path: string, relative: string, inventory: Inventory): FileIssue | undefined {
  if (inventory.directories.has(relative)) {
    return withDescriptor(path, directoryFlags, (fd) =>
      readDirectory(fd, relative + '/', inventory),
    );
  }
  const expected = inventory.manifest.get(relative);
  if (!expected) return 'unsafe_file';
  const result = readFile(path, expected);
  if (typeof result === 'string') return result;
  inventory.observed.push(result);
  return undefined;
}

export function observeSnapshotFiles(root: string, body: SnapshotBody): FileResult {
  const files = body.units.flatMap((unit) => unit.files);
  const manifest = new Map(files.map((file) => [file.path, file]));
  const directories = directoryPrefixes([...manifest.keys()]);
  const observed: ObservedFile[] = [];
  try {
    if (!isAbsolute(root) || realpathSync(root) !== root) return { issue: 'unsafe_file' };
    const issue = withDescriptor(root, directoryFlags, (fd) =>
      readDirectory(fd, '', { manifest, directories, observed }),
    );
    if (issue) return { issue };
    return observed.length === files.length ? { files: observed } : { issue: 'missing_file' };
  } catch (error) {
    return { issue: fileIssue(error) };
  }
}

const documentPrefix = '/synthetic-v3/';

function documentPath(sourcePath: string | null | undefined): string | undefined {
  if (!sourcePath?.startsWith(documentPrefix + 'docs/')) return undefined;
  const path = sourcePath.slice(documentPrefix.length);
  return path.split('/').every((part) => /^[a-z0-9._-]+$/.test(part) && !part.endsWith('.'))
    ? path
    : undefined;
}

function strings(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string');
}

function stringFields(value: Record<string, unknown>, keys: string): boolean {
  return keys.split(' ').every((key) => typeof value[key] === 'string');
}

function counts(value: unknown): boolean {
  return isRecord(value) && Object.values(value).every((item) => Number.isSafeInteger(item));
}

function isTenant(value: unknown): value is Tenant {
  return strings(value) && value.length === 2;
}

function isCheckpoint(value: unknown): value is Checkpoint {
  return (
    isRecord(value) &&
    stringFields(value, 'boundary snapshot cursor') &&
    ['generation', 'durable', 'checkpoint', 'ack'].every((key) => Number.isSafeInteger(value[key]))
  );
}

function isAccount(value: unknown): value is Account {
  return (
    isRecord(value) &&
    isTenant(value['tenant']) &&
    isTenant(value['registryTenant']) &&
    ['telegram', 'whatsapp', 'max'].some((provider) => value['provider'] === provider) &&
    stringFields(value, 'connector id targetId registryConnector nativeLineage') &&
    isCheckpoint(value['sql']) &&
    isCheckpoint(value['providerState'])
  );
}

function isFile(value: unknown): value is SnapshotFile {
  return (
    isRecord(value) &&
    stringFields(value, 'path sha256') &&
    (typeof value['tenant'] === 'string' || value['tenant'] === null) &&
    ['size', 'uid', 'gid', 'mode'].every((key) => Number.isSafeInteger(value[key]))
  );
}

function isStoreKey(value: unknown): value is StoreKey {
  if (!Array.isArray(value) || value.length !== 3) return false;
  return (
    strings(value[1]) &&
    storeClasses.some(([name, scope]) => value[0] === scope && value[2] === name)
  );
}

function isUnit(value: unknown): value is SnapshotUnit {
  if (!isRecord(value) || !stringFields(value, 'boundary snapshot')) return false;
  if (!isStoreKey(value['key'])) return false;
  const { files, method, capture } = value;
  if (!Array.isArray(files) || !files.every(isFile)) return false;
  if (method === 'boundaryB' || method === 'tree') return true;
  if (method === 'closed') return capture === 'checkpointed-and-closed';
  return method === 'wal' && capture === 'sealed-wal-rebuild-shm';
}

function isSource(value: unknown): boolean {
  return (
    isRecord(value) &&
    stringFields(value, 'installation release schemaSha256') &&
    isRecord(value['versions']) &&
    stringFields(value['versions'], 'postgres telegram whatsapp max') &&
    counts(value['sqlCounts'])
  );
}

function isBoundary(value: unknown): boolean {
  return (
    isRecord(value) &&
    stringFields(value, 'id snapshot sql files providers') &&
    typeof value['writersQuiesced'] === 'boolean'
  );
}

export function isSnapshot(
  value: Record<string, unknown>,
): value is Record<string, unknown> & SnapshotBody {
  const { scope, source, boundary, tenants, accounts, units } = value;
  return (
    scope === 'synthetic' &&
    isSource(source) &&
    isBoundary(boundary) &&
    Array.isArray(tenants) &&
    tenants.every(isTenant) &&
    Array.isArray(accounts) &&
    accounts.every(isAccount) &&
    Array.isArray(units) &&
    units.every(isUnit)
  );
}

export function documentEvidence({ units }: SnapshotBody): ReadonlyMap<string, SnapshotFile> {
  return new Map(
    units
      .filter((unit) => unit.key[2] === 'shared.documents')
      .flatMap((unit) => unit.files.map((file) => [file.path, file])),
  );
}

export function mediaIssue(
  documents: Iterable<Readonly<Record<string, string | null>>>,
  messages: ReadonlyMap<string, Readonly<Record<string, string | null>>>,
  body: SnapshotBody,
): 'media_binding' | 'ambiguous_map' | undefined {
  const media = documentEvidence(body);
  const seen = new Set<string>();
  for (const row of documents) {
    const path = documentPath(row['source_path']);
    if (!path) return 'media_binding';
    if (seen.has(path)) return 'ambiguous_map';
    seen.add(path);
    const status = row['status'];
    const file = media.get(path);
    const message = messages.get(row['message_id'] ?? '');
    if (!matchesDocument(status, file, row['tenant_id'], message)) return 'media_binding';
  }
  if ([...media.keys()].some((path) => !seen.has(path))) return 'media_binding';
  return undefined;
}

function matchesDocument(
  status: string | null | undefined,
  file: SnapshotFile | undefined,
  tenant: string | null | undefined,
  message: Readonly<Record<string, string | null>> | undefined,
): boolean {
  if (status === 'tombstone') return file === undefined && message?.['deleted'] === 't';
  return (
    (status === 'pending' || status === 'available') &&
    file !== undefined &&
    file.tenant === tenant &&
    message?.['deleted'] === 'f'
  );
}

export function mediaFacts(
  media: ReadonlyMap<string, SnapshotFile>,
  source: string | null | undefined,
): readonly [number, string] | null {
  const file = media.get(documentPath(source) ?? '');
  return file ? [file.size, file.sha256] : null;
}

export function sameCheckpoint(
  row: Readonly<Record<string, string | null>>,
  sql: Checkpoint,
): boolean {
  return isDeepStrictEqual(
    [
      row['boundary'],
      row['snapshot_id'],
      row['generation'],
      row['durable'],
      row['checkpoint'],
      row['ack'],
      row['cursor'],
    ],
    [
      sql.boundary,
      sql.snapshot,
      String(sql.generation),
      String(sql.durable),
      String(sql.checkpoint),
      String(sql.ack),
      sql.cursor,
    ],
  );
}
