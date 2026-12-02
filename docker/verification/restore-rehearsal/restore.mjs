import assert from 'node:assert/strict';
import {
  chmodSync, existsSync, lstatSync, readFileSync, readdirSync, unlinkSync,
} from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { join } from 'node:path';
import { connect } from 'node:net';
import {
  copy, definition, diskFiles, documents, folder, mediaPaths, nativeTables, seedFiles,
  sha256, verifySql,
} from './fixture.mjs';

const { preflight } = await import('/compiled/migration/messagebox-v3/preflight.js');
const started = performance.now();
const root = '/work';
const source = '/source';
const backup = '/backup';
const observed = (path) => diskFiles(join(path, 'files'));
const envelope = ['capture.json', 'manifest.json', 'schema.sql', 'logical.sql', 'pg-probes'];

function readCapture(path) {
  return JSON.parse(readFileSync(join(path, 'capture.json'), 'utf8'));
}

function verifyBytes(path, reference, match = 'PASS') {
  const expected = readCapture(reference);
  const manifest = readFileSync(join(reference, 'manifest.json'));
  const files = observed(path);
  const result = preflight({ kind: 'synthetic', expected, files, manifest });
  assert.equal(result.status, match, JSON.stringify(result.diagnostics));
  if (match === 'FAIL') return result;
  assert.equal(result.checkedUnits, 19);
  const bytes = files.reduce((sum, file) => sum + file.bytes.length, 0);
  const media = files.filter((file) => file.path.startsWith('docs/'));
  assert.deepEqual(media.map((file) => file.path), mediaPaths);
  assert.equal(media[0].bytes.toString('hex'), '00ff020a0c11');
  assert.equal(media[1].bytes.toString('hex'), '108011001516ff');
  assert.deepEqual(mediaPaths, documents.slice(0, 2).map((doc) => doc[3].slice('/synthetic-v3/'.length)));
  console.log('Preflight PASS ' + result.checkedUnits + ' units, ' + files.length + ' files, ' + bytes + ' bytes');
  return expected;
}

function restoreTree(from, to) {
  const toRoot = join(to, 'files');
  assert.notEqual(from, to);
  assert.equal(existsSync(toRoot), false);
  folder(toRoot);
  for (const file of observed(from)) copy(join(from, 'files', file.path), join(toRoot, file.path));
}

function checkSqlite(main, tables, withRows) {
  const db = new DatabaseSync(main);
  try {
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check, 'ok');
    const schema = db.prepare("SELECT name, sql FROM sqlite_schema WHERE type='table' ORDER BY name").all();
    const names = Object.keys(tables).sort();
    assert.deepEqual(schema.map(({ name, sql }) => [name, sql]), names.map((name) => [name, definition(name)]));
    for (const [table, rows] of Object.entries(tables)) {
      const actual = db.prepare('SELECT key, payload FROM ' + table + ' ORDER BY key').all();
      assert.deepEqual(actual.map((row) => [row.key, JSON.parse(row.payload)]), withRows ? rows : []);
    }
    db.exec('PRAGMA wal_checkpoint(TRUNCATE)');
  } finally {
    db.close();
  }
  assert(!existsSync(main + '-wal') && !existsSync(main + '-shm'));
}

function materializeSqlite(expected) {
  let walStores = 0;
  let closedStores = 0;
  for (const unit of expected.units) {
    if (!['wal', 'closed'].includes(unit.method)) continue;
    const tables = nativeTables(unit.key);
    const main = unit.files[0].path;
    const raw = join(root, 'files', main);
    const installed = join(root, 'recovered', main);
    if (unit.method === 'wal') {
      const mainOnly = join(root, 'controls', main);
      copy(raw, mainOnly);
      checkSqlite(mainOnly, tables, false);
      copy(raw + '-wal', installed + '-wal');
      walStores++;
    } else {
      closedStores++;
    }
    copy(raw, installed);
    assert(!existsSync(installed + '-shm'));
    checkSqlite(installed, tables, true);
    assert.equal(lstatSync(installed).mode & 0o777, 0o600);
    console.log('SQLite ' + unit.key[2] + ' ' + unit.method + ' integrity+schema+rows PASS');
  }
  assert.deepEqual([walStores, closedStores], [2, 8]);
}

function checkSqlEquivalence() {
  verifySql(root);
  const expected = readCapture(backup);
  assert.equal(expected.source.schemaSha256, sha256(readFileSync(join(root, 'schema.sql'))));
  for (const name of ['schema.sql', 'logical.sql', 'pg-probes']) {
    assert(readFileSync(join(root, name)).equals(readFileSync(join(backup, name))), 'PG comparison: ' + name);
  }
}

function incomplete() {
  const files = join(root, 'files');
  const unit = readCapture(backup).units.find((value) => value.method === 'wal');
  const missing = unit.files[1].path;
  folder(files);
  for (const item of observed(backup)) {
    if (item.path !== missing) copy(join(backup, 'files', item.path), join(files, item.path));
  }
  const rejected = verifyBytes(root, backup, 'FAIL');
  assert.deepEqual(rejected.diagnostics.map(({ code }) => code), ['missing_file']);
  assert.equal(existsSync(join(root, 'ready')), false);
  console.log('Incomplete destination refused missing_file with no ready receipt');
  process.exitCode = 75;
}

function writeFault() {
  verifyBytes(backup, backup);
  const files = join(root, 'files');
  folder(files);
  chmodSync(files, 0o500);
  try {
    assert.throws(
      () => copy(join(backup, 'files', mediaPaths[0]), join(files, 'received')),
      { code: 'EACCES' },
    );
  } finally {
    chmodSync(files, 0o700);
  }
  assert.deepEqual(readdirSync(files), []);
  console.log('Read-only directory denied archive file creation with EACCES');
  process.exitCode = 74;
}

async function environment() {
  const forbidden = /^(?:PG[A-Z_]*|.*(?:DSN|DATABASE_URL|DATABASE_BOOTSTRAP_URL|DATABASE_MIGRATION_URL).*)$/;
  assert.deepEqual(Object.keys(process.env).filter((key) => forbidden.test(key)), []);
  assert.deepEqual(readdirSync('/sys/class/net'), ['lo']);
  await new Promise((resolve, reject) => {
    const socket = connect({ host: '192.0.2.1', port: 443 });
    socket.setTimeout(2000, () => socket.destroy(new Error('Network isolation probe timed out')));
    socket.once('connect', () => {
      socket.destroy();
      reject(new Error('Unexpected egress'));
    });
    socket.once('error', (error) => error.code === 'ENETUNREACH' ? resolve() : reject(error));
  });
  console.log('Environment scrubbed; only loopback; egress ENETUNREACH');
}

const action = process.argv[2];
switch (action) {
  case 'environment':
    await environment();
    break;
  case 'seed':
    seedFiles(root, unlinkSync);
    unlinkSync(join(root, 'pgdump-input'));
    verifyBytes(root, root);
    break;
  case 'backup':
    verifyBytes(source, source);
    for (const name of envelope) copy(join(source, name), join(root, name));
    restoreTree(source, root);
    verifyBytes(root, root);
    break;
  case 'restore':
    checkSqlEquivalence();
    restoreTree(backup, root);
    materializeSqlite(verifyBytes(root, backup));
    verifyBytes(root, backup);
    break;
  case 'incomplete':
    checkSqlEquivalence();
    incomplete();
    break;
  case 'write-fault':
    writeFault();
    break;
  default:
    throw new Error('Unsupported fixture action');
}
console.log(action + ' engine checks ' + (performance.now() - started).toFixed(1) + ' ms');
