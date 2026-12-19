import { createHash } from 'node:crypto';
import { TextDecoder } from 'node:util';

export const inventoryPins = {
  mapping: {
    revision: 'MB4-090-A-static-r2',
    sha256: 'eeae697a83e89c13c9c3d94aeb29a432e95e92e8bd28f3178496f584c82360f4',
  },
  inventorySha256: '338c6ba9bd00b3779e9f687b7eaa3724f72059acc15d2787c545fc71c2811393',
  bootstrapSha256: 'fa3ae165b521436e43a61ac3fe677acca6872c9466ba76a41efb09dab1654b06',
  stateInventory: {
    revision: 'MB4-090-B-static-r1',
    sha256: '6a898864a397cc978c1604fb1bfdbd48394e617f80a6d8e8c0d760c4156e1fa5',
  },
  sourceCommit: 'c5148946340d06c9549ea3a539daab723c88fad5',
  targetSnapshotSha256: 'f7e5f02281d7dfb3d05ce3127cdde467b768580a7229a74caf22802583079d96',
  policySha256: 'bc90aa5027bba457c072520d9a9faefc810180f5b793f5030c20ab2005020dad',
} as const;

export const storeClasses = [
  ['shared.business_sql', 'deployment', 'boundaryB'],
  ['shared.documents', 'deployment', 'tree'],
  ['shared.private_config', 'deployment', 'boundaryB'],
  ['shared.runtime_ipc', 'deployment', 'recreate'],
  ['telegram.company_app_settings', 'tenant', 'tree'],
  ['telegram.registry', 'connector', 'sqlite'],
  ['telegram.account_tree', 'account', 'tree'],
  ['telegram.worker_ledger', 'account', 'sqlite'],
  ['telegram.telethon_session', 'account', 'sqlite'],
  ['telegram.credentials', 'account', 'tree'],
  ['whatsapp.registry', 'connector', 'sqlite'],
  ['whatsapp.account_tree', 'account', 'tree'],
  ['whatsapp.events_ledger', 'account', 'sqlite'],
  ['whatsapp.sdk_session', 'account', 'sqlite'],
  ['max.connector_ledger', 'connector', 'sqlite'],
  ['max.calls_ledger', 'connector', 'sqlite'],
  ['max.account_tree', 'account', 'tree'],
  ['max.sdk_account', 'account', 'sqlite'],
] as const;

type StoreClass = (typeof storeClasses)[number][0];
type Provider = 'telegram' | 'whatsapp' | 'max';
export type Tenant = readonly [companyId: string, tenantId: string];
export type StoreKey = readonly [(typeof storeClasses)[number][1], readonly string[], StoreClass];

export interface Checkpoint {
  readonly boundary: string;
  readonly snapshot: string;
  readonly generation: number;
  readonly durable: number;
  readonly checkpoint: number;
  readonly ack: number;
  readonly cursor: string;
}

export interface Account {
  readonly tenant: Tenant;
  readonly provider: Provider;
  readonly connector: string;
  readonly id: string;
  readonly targetId: string;
  readonly registryTenant: Tenant;
  readonly registryConnector: string;
  readonly nativeLineage: string;
  readonly sql: Checkpoint;
  readonly providerState: Checkpoint;
}

export interface SnapshotFile {
  readonly path: string;
  readonly tenant: string | null;
  readonly size: number;
  readonly sha256: string;
  readonly uid: number;
  readonly gid: number;
  readonly mode: number;
}

export type SnapshotUnit = {
  readonly key: StoreKey;
  readonly boundary: string;
  readonly snapshot: string;
  readonly files: readonly SnapshotFile[];
} & (
  | { readonly method: 'boundaryB' | 'tree' }
  | { readonly method: 'closed'; readonly capture: 'checkpointed-and-closed' }
  | { readonly method: 'wal'; readonly capture: 'sealed-wal-rebuild-shm' }
);

export interface SnapshotBody {
  readonly scope: 'synthetic';
  readonly source: {
    readonly installation: string;
    readonly release: string;
    readonly schemaSha256: string;
    readonly versions: Readonly<Record<'postgres' | Provider, string>>;
    readonly sqlCounts: Readonly<Record<string, number>>;
  };
  readonly boundary: {
    readonly id: string;
    readonly snapshot: string;
    readonly sql: string;
    readonly files: string;
    readonly providers: string;
    readonly writersQuiesced: boolean;
  };
  readonly tenants: readonly Tenant[];
  readonly accounts: readonly Account[];
  readonly units: readonly SnapshotUnit[];
}

const formatVersion = 1;

export function sha256(bytes: Uint8Array | string): string {
  return createHash('sha256').update(bytes).digest('hex');
}

export function sealManifest(body: SnapshotBody): Buffer {
  return Buffer.from(
    JSON.stringify({
      formatVersion,
      pins: inventoryPins,
      bodySha256: sha256(JSON.stringify(body)),
      body,
    }),
  );
}

export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

type DecodedManifest =
  | { readonly status: 'decoded'; readonly pins: unknown; readonly body: Record<string, unknown> }
  | { readonly status: 'invalid'; readonly code: 'manifest_format' | 'body_checksum' };

export function decodeManifest(bytes: Uint8Array): DecodedManifest {
  try {
    const raw = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    const envelope: unknown = JSON.parse(raw);
    if (
      !isRecord(envelope) ||
      JSON.stringify(envelope) !== raw ||
      Object.keys(envelope).length !== 4 ||
      envelope['formatVersion'] !== formatVersion ||
      !isRecord(envelope['body'])
    ) {
      return { status: 'invalid', code: 'manifest_format' };
    }
    const body = envelope['body'];
    if (sha256(JSON.stringify(body)) !== envelope['bodySha256']) {
      return { status: 'invalid', code: 'body_checksum' };
    }
    return { status: 'decoded', pins: envelope['pins'], body };
  } catch (error) {
    if ([SyntaxError, TypeError, RangeError].some((kind) => error instanceof kind)) {
      return { status: 'invalid', code: 'manifest_format' };
    }
    throw error;
  }
}

function checkIdentity(value: string): boolean {
  return (
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(value) &&
    value !== '00000000-0000-0000-0000-000000000000'
  );
}

export function hasCanonicalScopes(body: SnapshotBody): boolean {
  const tenants = new Set(body.tenants.map(([company]) => company));
  const accounts = new Set(body.accounts.map(({ id }) => id));
  return (
    tenants.size > 0 &&
    accounts.size > 0 &&
    tenants.size === body.tenants.length &&
    accounts.size === body.accounts.length &&
    body.tenants.every(([company, tenant]) => checkIdentity(company) && company === tenant) &&
    body.accounts.every(
      ({ tenant: [company, tenant], connector, id, targetId }) =>
        tenants.has(company) &&
        company === tenant &&
        checkIdentity(id) &&
        targetId === id &&
        /^[a-z0-9][a-z0-9_-]{0,63}$/.test(connector),
    )
  );
}

export function requiredStoreKeys(body: SnapshotBody): ReadonlyMap<string, StoreKey> {
  const keys = new Map<string, StoreKey>();
  const installation = body.source.installation;
  for (const [id, scope] of storeClasses) {
    if (scope === 'deployment' && id !== 'shared.runtime_ipc') {
      const key: StoreKey = [scope, [installation], id];
      keys.set(JSON.stringify(key), key);
    }
  }
  for (const { tenant, provider, connector, id } of body.accounts) {
    const scopes = {
      deployment: [installation],
      tenant: [installation, ...tenant],
      connector: [installation, provider, connector],
      account: [installation, ...tenant, provider, connector, id],
    };
    for (const [store, scope] of storeClasses) {
      if (store.startsWith(provider + '.')) {
        const key: StoreKey = [scope, scopes[scope], store];
        keys.set(JSON.stringify(key), key);
      }
    }
  }
  return keys;
}

function sqlitePageSize(database: Buffer): number {
  if (database.length < 100 || !database.subarray(0, 16).equals(Buffer.from('SQLite format 3\0'))) {
    return 0;
  }
  const size = database.readUInt16BE(16);
  const pageSize = size === 1 ? 65_536 : size;
  return pageSize >= 512 && (pageSize & (pageSize - 1)) === 0 && database.length % pageSize === 0
    ? pageSize
    : 0;
}

export function isClosedSqlite(main: Buffer): boolean {
  const pageSize = sqlitePageSize(main);
  const mode = main[18];
  return (
    pageSize > 0 &&
    (mode === 1 || mode === 2) &&
    main[19] === mode &&
    main.readUInt32BE(24) === main.readUInt32BE(92) &&
    main.readUInt32BE(28) === main.length / pageSize
  );
}

type WalChecksum = readonly [number, number];

function walChecksum(bytes: Buffer, seed: WalChecksum, littleEndian: boolean): WalChecksum {
  let [first, second] = seed;
  const read = littleEndian ? bytes.readUInt32LE.bind(bytes) : bytes.readUInt32BE.bind(bytes);
  for (let offset = 0; offset < bytes.length; offset += 8) {
    first = (first + read(offset) + second) >>> 0;
    second = (second + read(offset + 4) + first) >>> 0;
  }
  return [first, second];
}

function hasChecksum(bytes: Buffer, offset: number, [first, second]: WalChecksum): boolean {
  return bytes.readUInt32BE(offset) === first && bytes.readUInt32BE(offset + 4) === second;
}

function hasWalHeader(wal: Buffer, size: number): boolean {
  const frameSize = size + 24;
  if (wal.length < 32 + frameSize || (wal.length - 32) % frameSize !== 0) return false;
  return (
    [0x377f0682, 0x377f0683].includes(wal.readUInt32BE(0)) &&
    wal.readUInt32BE(4) === 3_007_000 &&
    wal.readUInt32BE(8) === size
  );
}

export function isWalSnapshot(main: Buffer, wal: Buffer): boolean {
  const size = sqlitePageSize(main);
  return (
    size > 0 &&
    main[18] === 2 &&
    main[19] === 2 &&
    hasWalHeader(wal, size) &&
    hasValidWalFrames(wal, size + 24)
  );
}

function hasValidWalFrames(wal: Buffer, frameSize: number): boolean {
  const littleEndian = wal.readUInt32BE(0) === 0x377f0682;
  const salt = wal.subarray(16, 24);
  let checksum = walChecksum(wal.subarray(0, 24), [0, 0], littleEndian);
  if (!hasChecksum(wal, 24, checksum)) return false;

  for (let start = 32; start < wal.length; start += frameSize) {
    const frame = wal.subarray(start, start + frameSize);
    checksum = walChecksum(
      frame.subarray(24),
      walChecksum(frame.subarray(0, 8), checksum, littleEndian),
      littleEndian,
    );
    if (
      frame.readUInt32BE(0) === 0 ||
      !frame.subarray(8, 16).equals(salt) ||
      !hasChecksum(frame, 16, checksum)
    )
      return false;
  }
  return wal.readUInt32BE(wal.length - frameSize + 4) > 0;
}

export function hasUniquePaths(paths: readonly string[]): boolean {
  const keys = new Set(paths);
  return (
    keys.size === paths.length &&
    paths.every((path) => {
      const parts = path.split('/');
      parts.pop();
      return parts.every((_, index) => !keys.has(parts.slice(0, index + 1).join('/')));
    })
  );
}

export function supportedMethod(unit: SnapshotUnit): boolean {
  const protocol = storeClasses.find(([id]) => id === unit.key[2])?.[2];
  if (protocol === 'sqlite') return unit.method === 'closed' || unit.method === 'wal';
  return unit.method === protocol && unit.files.length > 0;
}

// MB4-094 R07 hashes the ordered JSON from the receipt. Quarantine is a separate R02 invariant.
export interface RecoveryState
  extends Readonly<Record<'storage' | 'journal' | 'quarantine', string>> {
  readonly target: Readonly<Record<string, unknown>>;
  readonly streams: readonly unknown[];
}

export function recoveryHashes(
  state: RecoveryState,
): Record<'projectionSha256' | 'ledgerSha256', string> {
  return {
    projectionSha256: sha256(JSON.stringify([state.target, state.storage])),
    ledgerSha256: sha256(JSON.stringify([state.journal, state.streams])),
  };
}
