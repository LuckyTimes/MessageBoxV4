import { Buffer } from 'node:buffer';
import { readFileSync, statSync } from 'node:fs';

import { sealManifest, sha256 } from '../backup-manifest.js';
import type { Account, SnapshotBody, SnapshotUnit, StoreKey, Tenant } from '../backup-manifest.js';
import type { ObservedFile } from '../preflight.js';

const fixtureRoot = new URL('./sqlite-fixture/', import.meta.url);
const sqliteFiles = ['closed.sqlite', 'wal-main.sqlite', 'wal-main.sqlite-wal'] as const;
const [closed, main, wal] = sqliteFiles.map((name) => readFileSync(new URL(name, fixtureRoot)));
const id = (sequence: number): string =>
  '10000000-0000-4000-8000-' + String(sequence).padStart(12, '0');
const a: Tenant = [id(1), id(1)];
const b: Tenant = [id(2), id(2)];
const source = {
  installation: 'synthetic-mb4-091',
  release: 'synthetic-v3-r1',
  versions: {
    postgres: 'fixture-18',
    telegram: 'fixture-1',
    whatsapp: 'fixture-2',
    max: 'fixture-3',
  },
  schemaSha256: sha256('fixture SQL catalogue'),
  sqlCounts: { company: 2, account: 4 },
};
const boundary = {
  id: 'synthetic-freeze',
  snapshot: 'synthetic-snapshot',
  sql: 'synthetic-freeze',
  files: 'synthetic-freeze',
  providers: 'synthetic-freeze',
  writersQuiesced: true,
};
const checkpoint = {
  boundary: boundary.id,
  snapshot: boundary.snapshot,
  generation: 1,
  durable: 27,
  checkpoint: 23,
  ack: 21,
  cursor: 'synthetic-cursor',
};
function account(tenant: Tenant, provider: Account['provider'], sequence: number): Account {
  return {
    tenant,
    provider,
    connector: provider,
    id: id(sequence),
    targetId: id(sequence),
    registryTenant: tenant,
    registryConnector: provider,
    nativeLineage: 'synthetic-lineage',
    sql: checkpoint,
    providerState: checkpoint,
  };
}

const accounts = [
  account(a, 'telegram', 3),
  account(b, 'whatsapp', 4),
  account(a, 'max', 5),
  account(b, 'max', 6),
];

function key(scope: StoreKey[0], identity: readonly string[], store: StoreKey[2]): StoreKey {
  return [scope, [source.installation, ...identity], store];
}

const aTelegram = [...a, 'telegram', 'telegram', id(3)];
const bWhatsApp = [...b, 'whatsapp', 'whatsapp', id(4)];
const layouts: readonly (readonly [StoreKey, SnapshotUnit['method']])[] = [
  [key('deployment', [], 'shared.business_sql'), 'boundaryB'],
  [key('deployment', [], 'shared.documents'), 'tree'],
  [key('deployment', [], 'shared.private_config'), 'boundaryB'],
  [key('tenant', a, 'telegram.company_app_settings'), 'tree'],
  [key('connector', ['telegram', 'telegram'], 'telegram.registry'), 'closed'],
  [key('account', aTelegram, 'telegram.account_tree'), 'tree'],
  [key('account', aTelegram, 'telegram.worker_ledger'), 'closed'],
  [key('account', aTelegram, 'telegram.telethon_session'), 'closed'],
  [key('account', aTelegram, 'telegram.credentials'), 'tree'],
  [key('connector', ['whatsapp', 'whatsapp'], 'whatsapp.registry'), 'closed'],
  [key('account', bWhatsApp, 'whatsapp.account_tree'), 'tree'],
  [key('account', bWhatsApp, 'whatsapp.events_ledger'), 'wal'],
  [key('account', bWhatsApp, 'whatsapp.sdk_session'), 'closed'],
  [key('connector', ['max', 'max'], 'max.connector_ledger'), 'wal'],
  [key('connector', ['max', 'max'], 'max.calls_ledger'), 'closed'],
  [key('account', [...a, 'max', 'max', id(5)], 'max.account_tree'), 'tree'],
  [key('account', [...a, 'max', 'max', id(5)], 'max.sdk_account'), 'closed'],
  [key('account', [...b, 'max', 'max', id(6)], 'max.account_tree'), 'tree'],
  [key('account', [...b, 'max', 'max', id(6)], 'max.sdk_account'), 'closed'],
];

const sentinel = 'synthetic-private-content-sentinel';
function observation(path: string, bytes: Buffer): ObservedFile {
  return { path, bytes, kind: 'regular', uid: 1000, gid: 1000, mode: 0o600, links: 1 };
}
function fileSet(method: SnapshotUnit['method'], index: number): readonly ObservedFile[] {
  const dir = 'store-' + String(index);
  if (!closed || !main || !wal) throw new Error('SQLite fixture missing');
  switch (method) {
    case 'wal':
      return [observation(dir + '/main.sqlite', main), observation(dir + '/main.sqlite-wal', wal)];
    case 'closed':
      return [observation(dir + '/main.sqlite', closed)];
    case 'tree':
    case 'boundaryB':
      return [observation(dir + '/body', Buffer.from(sentinel + String(index)))];
  }
}

function unit(
  key: StoreKey,
  method: SnapshotUnit['method'],
  observed: readonly ObservedFile[],
): SnapshotUnit {
  const files = observed.map(({ path, bytes, uid, gid, mode }, index) => ({
    path,
    uid,
    gid,
    mode,
    size: bytes.length,
    sha256: sha256(bytes),
    tenant: key[2] === 'shared.documents' ? (index === 0 ? a[1] : b[1]) : null,
  }));
  const base = { key, boundary: boundary.id, snapshot: boundary.snapshot, files };
  if (method === 'closed') return { ...base, method, capture: 'checkpointed-and-closed' };
  if (method === 'wal') return { ...base, method, capture: 'sealed-wal-rebuild-shm' };
  return { ...base, method };
}

const observedSets = layouts.map(([store, method], index) =>
  store[2] === 'shared.documents'
    ? [
        observation('docs/a/.pending', Buffer.from('synthetic A')),
        observation('docs/b/attachment', Buffer.from('synthetic B')),
      ]
    : fileSet(method, index),
);
const units = layouts.map(([store, method], index) =>
  unit(store, method, observedSets[index] ?? []),
);
const expected: SnapshotBody = {
  scope: 'synthetic',
  source,
  boundary,
  tenants: [a, b],
  accounts,
  units,
};
const files = observedSets.flat();
const manifest = sealManifest(expected);
const input = { kind: 'synthetic', expected, files, manifest } as const;
const replaceUnit = (
  store: StoreKey[2],
  change: (value: SnapshotUnit) => SnapshotUnit,
): SnapshotBody => ({
  ...expected,
  units: units.map((value) => (value.key[2] === store ? change(value) : value)),
});
const replaceAccount = (change: (value: Account) => Account): SnapshotBody => ({
  ...expected,
  accounts: accounts.map((value) => (value.id === id(3) ? change(value) : value)),
});

function diskState(): object[] {
  return sqliteFiles.map((name) => {
    const path = new URL(name, fixtureRoot);
    const stat = statSync(path, { bigint: true });
    return {
      hash: sha256(readFileSync(path)),
      ino: stat.ino,
      size: stat.size,
      mode: stat.mode,
      mtime: stat.mtimeNs,
      ctime: stat.ctimeNs,
    };
  });
}

export {
  a,
  b,
  boundary,
  checkpoint,
  diskState,
  expected,
  files,
  id,
  input,
  manifest,
  observation,
  replaceAccount,
  replaceUnit,
  sentinel,
  source,
  unit,
  units,
};
