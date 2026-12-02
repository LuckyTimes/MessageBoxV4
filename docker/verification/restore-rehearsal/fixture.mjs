import assert from 'node:assert/strict';
import {
  chmodSync, copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync,
  readdirSync, renameSync, writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const { requiredStoreKeys, sealManifest, sha256, storeClasses } =
  await import('/compiled/migration/messagebox-v3/backup-manifest.js');

const mediaPaths = ['docs/a/.pending', 'docs/b/attachment'];
const id = (n) => '91000000-0000-4000-8000-' + String(n).padStart(12, '0');
const boundary = {
  id: 'synthetic-freeze-b', snapshot: 'synthetic-snapshot-b',
  sql: 'synthetic-freeze-b', files: 'synthetic-freeze-b', providers: 'synthetic-freeze-b',
  writersQuiesced: true,
};
const ids = [3, 4, 5, 6];
const providers = ['telegram', 'whatsapp', 'max', 'max'];
const tenants = [[id(1), id(1)], [id(2), id(2)]];
const counts = { company: 2, member: 6, account: 4, dialog: 2, message: 4, document: 3, delivery: 4 };

const accounts = ids.map((n, i) => {
  const tenant = tenants[i % 2];
  const provider = providers[i];
  const state = {
    boundary: boundary.id, snapshot: boundary.snapshot, generation: n,
    durable: 30 + n, checkpoint: 26 + n, ack: 21 + n, cursor: 'synthetic-cursor-' + n,
  };
  return {
    tenant, provider, connector: provider, id: id(n), targetId: id(n), registryTenant: tenant,
    registryConnector: provider, nativeLineage: '91000000000000000' + n,
    sql: state, providerState: state,
  };
});
const commands = ids.map((n) => [id(n), 'provider-key-' + n, n % 2 ? 'unknown' : 'confirmed']);
const documents = [
  [id(51), id(1), id(41), '/synthetic-v3/' + mediaPaths[0], 'pending', '2026-11-30T00:00:00Z', 2],
  [id(52), id(2), id(42), '/synthetic-v3/' + mediaPaths[1], 'available', '2026-11-30T00:00:00Z', 0],
  [id(53), id(2), id(44), '/synthetic-v3/docs/b/removed', 'tombstone', '2026-11-01T00:00:00Z', 1],
];
const aclLabels = [
  'catalog-acl', 'fixture_owner_a', 'fixture_owner_b', 'fixture_employee_a',
  'fixture_employee_b', 'fixture_admin_a', 'fixture_disabled_owner_b', 'platform-denied',
];

function verifySql(root) {
  const rows = readFileSync(join(root, 'pg-probes'), 'utf8').trimEnd().split('\n');
  const groups = Map.groupBy(rows, (row) => row.split('|', 1)[0]);
  const input = (label) => groups.get(label).map((row) => JSON.parse(row.slice(label.length + 1)));
  const [catalog] = input('catalog');
  assert.match(catalog.postgres, /^18[0-9]{4}$/);
  assert.deepEqual(catalog, { postgres: catalog.postgres, ...counts, release: 1, eventSeq: 117 });
  const sqlAccounts = accounts.map((account) => {
    const projection = { ...account };
    delete projection.providerState;
    return projection;
  });
  assert.deepEqual(input('account'), sqlAccounts);
  assert.deepEqual(input('command'), commands);
  assert.deepEqual(input('document'), documents);
  assert.deepEqual(rows.slice(12), aclLabels.map((label) => label + '|true'));
  console.log('SQL engine ' + catalog.postgres + ', eight ACL/catalog probes and exact IDs/relations PASS');
  return catalog.postgres;
}

const readPayload = (path) => readFileSync(path);
const folder = (path) => mkdirSync(path, { mode: 0o700, recursive: true });
function put(path, value) {
  folder(dirname(path));
  writeFileSync(path, value, { mode: 0o600, flag: 'wx' });
}

function copy(source, target) {
  folder(dirname(target));
  copyFileSync(source, target, 1);
  chmodSync(target, 0o600);
}

function diskFiles(root, relative = '') {
  const base = join(root, relative);
  const parent = lstatSync(base);
  assert(parent.isDirectory() && (parent.mode & 0o777) === 0o700);
  assert.equal(parent.uid, process.getuid());
  assert.equal(parent.gid, process.getgid());
  return readdirSync(base).sort().flatMap((name) => {
    const path = join(relative, name);
    const disk = join(root, path);
    const stat = lstatSync(disk);
    if (stat.isDirectory()) return diskFiles(root, path);
    assert(stat.isFile() && stat.nlink === 1);
    return [{
      path, bytes: readPayload(disk), kind: 'regular', links: stat.nlink,
      uid: stat.uid, gid: stat.gid, mode: stat.mode & 0o777,
    }];
  });
}

function nativeTables(key) {
  const [scope, identities, store] = key;
  const scoped = accounts.filter((a) =>
    scope === 'connector' ? a.connector === identities.at(-1) : a.id === identities.at(-1));
  const rows = (select) => scoped.map((a) => [a.id, select(a)]);
  const owners = rows((a) => [a.tenant[0], a.connector, false]);
  const identity = rows((a) => [a.nativeLineage, a.registryTenant[1], 'synthetic-auth-marker']);
  const checkpoints = rows((a) => a.providerState);
  const sends = rows((a) => commands.find(([account]) => account === a.id).slice(1));
  const reservations = rows(() => ({ state: 'terminal', journal: 'synthetic-call-history' }));
  const recovery = rows(() => ({ firstConnectedAtMs: '1795910000123', stopped: true, terminal: true }));
  const events = rows((a) => ({ committed: a.providerState.durable, cursor: a.providerState.cursor }));
  switch (store) {
    case 'telegram.registry':
    case 'whatsapp.registry':
      return { owners };
    case 'telegram.telethon_session':
    case 'whatsapp.sdk_session':
    case 'max.sdk_account':
      return { identity };
    case 'telegram.worker_ledger':
      return { checkpoints, sends, reservations, events, imports: recovery };
    case 'whatsapp.events_ledger':
      return { checkpoints, sends, reservations, events, recovery, media: rows(() => ['pending']), story: rows(() => ['expired']) };
    case 'max.connector_ledger':
      return {
        owners, identity, checkpoints, sends, events, recovery,
        attempts: sends, acks: rows((a) => a.providerState.ack), histories: recovery,
        media: rows(() => ['0001ff']), media_jobs: rows(() => ['pending']),
        media_message_blocks: rows(() => ['tombstone']), cache_contexts: identity,
      };
    case 'max.calls_ledger':
      return { reservations, devices: rows((a) => [a.nativeLineage, id(80)]) };
    default:
      throw new Error('Unregistered synthetic SQLite store');
  }
}

const definition = (table) =>
  'CREATE TABLE ' + table + ' (key TEXT PRIMARY KEY, payload TEXT NOT NULL CHECK(json_valid(payload)))';

function makeSqlite(main, method, tables) {
  folder(dirname(main));
  const working = main + '.capture';
  const db = new DatabaseSync(working);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA wal_autocheckpoint=0; PRAGMA synchronous=FULL');
  db.exec(Object.keys(tables).map(definition).join('; '));
  db.exec('PRAGMA wal_checkpoint(TRUNCATE); BEGIN IMMEDIATE');
  for (const [table, rows] of Object.entries(tables)) {
    const insert = db.prepare('INSERT INTO ' + table + ' VALUES (?, ?)');
    for (const [key, value] of rows) insert.run(key, JSON.stringify(value));
  }
  db.exec('COMMIT');
  if (method === 'wal') {
    copy(working, main);
    copy(working + '-wal', main + '-wal');
  }
  db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  db.close();
  assert(!existsSync(working + '-wal') && !existsSync(working + '-shm'));
  if (method === 'closed') {
    renameSync(working, main);
    chmodSync(main, 0o600);
  } else {
    // The closed scratch database is outside the admitted tree and never part of the archive.
    return working;
  }
}

function sqliteMethod(store) {
  if (['whatsapp.events_ledger', 'max.connector_ledger'].includes(store)) return 'wal';
  return storeClasses.some(([name, , kind]) => name === store && kind === 'sqlite') ? 'closed' : 'tree';
}

function buildUnit(root, key, ordinal, removeScratch) {
  const store = key[2];
  const dir = 'private/' + store + '/' + ordinal;
  const filesRoot = join(root, 'files');
  let method = sqliteMethod(store);
  let paths;
  if (method === 'closed' || method === 'wal') {
    const main = dir + '/main.sqlite';
    const scratch = makeSqlite(join(filesRoot, main), method, nativeTables(key));
    if (scratch) removeScratch(scratch);
    paths = method === 'wal' ? [main, main + '-wal'] : [main];
  } else if (store === 'shared.documents') {
    paths = mediaPaths;
    put(join(filesRoot, paths[0]), Buffer.from([0, 255, 2, 10, 12, 17]));
    put(join(filesRoot, paths[1]), Buffer.from([16, 128, 17, 0, 21, 22, 255]));
  } else if (store === 'shared.business_sql') {
    method = 'boundaryB';
    paths = [dir + '/business.pgdump'];
    copy(join(root, 'pgdump-input'), join(filesRoot, paths[0]));
  } else {
    if (store === 'shared.private_config') method = 'boundaryB';
    const hidden = store === 'telegram.company_app_settings' ? '/.telegram-app/' : '/';
    paths = [dir + hidden + 'state.json'];
    put(join(filesRoot, paths[0]), JSON.stringify({
      marker: 'MB4_PRIVATE_FIXTURE_SENTINEL', scoped: key[1], cursor: 'synthetic-freeze-b',
    }));
  }
  const files = paths.map((path, i) => {
    const disk = join(filesRoot, path);
    const { uid, gid, size, mode } = lstatSync(disk);
    return { path, uid, gid, size, mode: mode & 0o777, sha256: sha256(readPayload(disk)),
      tenant: store === 'shared.documents' ? tenants[i][1] : null };
  });
  const capture = method === 'wal' ? 'sealed-wal-rebuild-shm' : 'checkpointed-and-closed';
  return {
    key, boundary: boundary.id, snapshot: boundary.snapshot, method, files,
    ...(['wal', 'closed'].includes(method) ? { capture } : {}),
  };
}

function seedFiles(root, removeScratch) {
  const postgres = verifySql(root);
  const expected = {
    scope: 'synthetic',
    source: {
      installation: 'synthetic-mb4-091-b', release: 'mb4-091-rehearsal-r1',
      schemaSha256: sha256(readPayload(join(root, 'schema.sql'))),
      versions: { postgres, telegram: 'fixture-1', whatsapp: 'fixture-1', max: 'fixture-1' },
      sqlCounts: counts,
    },
    boundary, tenants, accounts, units: [],
  };
  expected.units = [...requiredStoreKeys(expected).values()]
    .map((key, i) => buildUnit(root, key, i + 1, removeScratch));
  assert.equal(expected.units.length, 19);
  put(join(root, 'capture.json'), JSON.stringify(expected));
  put(join(root, 'manifest.json'), sealManifest(expected));
  return expected;
}

export {
  aclLabels, copy, diskFiles, documents, folder, mediaPaths, nativeTables,
  definition, put, seedFiles, sha256, verifySql,
};
