import assert from 'node:assert/strict';
import { createHash, X509Certificate } from 'node:crypto';
import { mkdir, readFile, realpath, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

const root = '/workspace';
const evidence = root + '/.cache/messagebox-v4/MB4-020';
const inventoryPath = 'scripts/database/security-inventory.json';
const journalPath = 'apps/api/drizzle/meta/_journal.json';
const sha256 = (bytes) => createHash('sha256').update(bytes).digest('hex');

async function read(path) {
  const absolute = resolve(root, path);
  assert.ok(absolute.startsWith(root + '/') && (await realpath(absolute)) === absolute);
  return readFile(absolute);
}

async function inputs() {
  const inventory = JSON.parse(await read(inventoryPath));
  const journal = JSON.parse(await read(journalPath)).entries;
  assert.match(inventory.batch, /^[0-9]+(_[0-9]+)+$/);
  assert.ok(journal.length > 0);
  assert.match(journal.at(-1).tag, new RegExp('^[0-9]{4}_mb4_security_' + inventory.batch + '$'));
  const inventorySha256 = sha256(JSON.stringify(inventory));
  const paths = [journalPath];
  for (const [index, entry] of journal.entries()) {
    assert.equal(entry.idx, index);
    assert.match(entry.tag, /^[0-9]{4}_[a-zA-Z0-9_-]+$/);
    assert.ok(Number.isSafeInteger(entry.when) && entry.when > (journal[index - 1]?.when ?? 0));
    paths.push('apps/api/drizzle/meta/' + String(index).padStart(4, '0') + '_snapshot.json');
  }
  const sqlPaths = journal.map(({ tag }) => 'apps/api/drizzle/' + tag + '.sql');
  const security = await read(sqlPaths.at(-1));
  assert.equal(
    security.toString().split('\n')[0],
    '-- Generated from reviewed security inventory ' + inventorySha256,
  );
  paths.push(...sqlPaths);
  const files = await Promise.all(
    paths.map(async (path) => ({ path, sha256: sha256(await read(path)) })),
  );
  for (const source of inventory.sources) {
    assert.match(
      source.path,
      /^apps\/api\/src\/modules\/[a-z-]+\/infrastructure\/persistence\/[a-z.-]+\.table\.ts$/,
    );
    assert.equal(
      sha256(await read(source.path)),
      source.sha256,
      'Changed inventory source: ' + source.path,
    );
  }
  if (inventory.attachmentBindingPolicy) {
    const { path, sha256: hash } = inventory.attachmentBindingPolicy;
    assert.match(path, /^scripts\/database\/[a-z0-9_-]+\.sql$/);
    assert.equal(sha256(await read(path)), hash);
    files.push({ path, sha256: hash });
  }
  const tables = inventory.tables.map(({ schema, name }) => schema + '.' + name).sort();
  const receipt =
    JSON.stringify({ inventorySha256, batch: inventory.batch, files, tables }, null, 2) + '\n';
  return {
    receipt,
    suffix: inventory.batch === '022_023_028' ? '' : '-' + inventory.batch,
    migrations: journal.map((entry, index) => ({
      hash: files[index + 1 + journal.length].sha256,
      createdAt: entry.when,
    })),
    tables,
  };
}

async function webAssets() {
  const dist = 'apps/web/dist';
  const index = (await read(dist + '/index.html')).toString();
  const paths = Array.from(
    index.matchAll(/(?:href|src)="(\/assets\/index-[A-Za-z0-9_-]+\.(?:js|css))"/g),
    (match) => match[1],
  );
  assert.equal(paths.filter((path) => path.endsWith('.js')).length, 1);
  assert.equal(paths.filter((path) => path.endsWith('.css')).length, 1);
  const css = await read(dist + paths.find((path) => path.endsWith('.css')));
  const fonts = [
    ...new Set(css.toString().match(/\/fonts\/onest-[a-z-]+-wght-normal\.woff2/g)),
  ].sort();
  assert.ok(fonts.length > 0);
  const script = await read(dist + paths.find((path) => path.endsWith('.js')));
  const workers = new Set(
    Array.from(
      script.toString().matchAll(/(["'\x60])(\/assets\/pcm-worklet-[A-Za-z0-9_-]+\.js)\1/g),
      (match) => match[2],
    ),
  );
  assert.equal(workers.size, 1, 'Expected exactly one PCM worklet in this Web entry');
  const [worklet] = workers;
  paths.push(worklet, ...fonts);
  return { dist, paths, worklet };
}

async function assets() {
  const { dist, paths } = await webAssets();
  for (const path of paths) console.log(sha256(await read(dist + path)) + '  ' + path);
  await writeFile('/tls/assets.json', JSON.stringify(paths, null, 2) + '\n', { flag: 'wx' });
}

export async function inspectWorklet(send, certificate, origins) {
  const cert = new X509Certificate(certificate);
  assert.ok(Date.parse(cert.validFrom) <= Date.now() && Date.now() < Date.parse(cert.validTo));
  assert.equal(cert.checkHost('unlisted084.test'), undefined);
  for (const origin of origins) {
    const { hostname } = new URL(origin);
    assert.equal(cert.checkHost(hostname, { subject: 'never', wildcards: false }), hostname);
  }
  const { dist, worklet } = await webAssets();
  const expected = sha256(await read(dist + worklet));
  const result = await send('GET', worklet);
  assert.equal(result.status, 200);
  assert.match(result.headers['content-type'], /^(application|text)\/javascript\b/);
  assert.equal(sha256(result.body), expected);
  const head = await send('HEAD', worklet);
  assert.equal(head.status, 200);
  assert.equal(head.body.length, 0);
  for (const path of [worklet + '?v=other', worklet.replace('.js', '-other.js')])
    assert.equal((await send('GET', path)).status, 404);
  return { worklet, sha256: expected, tlsNames: origins.length, query: 404, unlisted: 404 };
}

async function receipt(mode) {
  const expected = await inputs();
  const file = evidence + '/generated-batch' + expected.suffix + '.json';
  if (mode === 'prepare') {
    await mkdir(evidence, { recursive: true });
    await writeFile(file, expected.receipt, { flag: 'wx' });
    return;
  }
  const verification = JSON.parse(
    await read(evidence + '/migration-verification' + expected.suffix + '.json'),
  );
  assert.equal(verification.status, 'PASS');
  assert.equal(verification.database, 'mb4_synthetic_verify');
  assert.equal(verification.receiptSha256, sha256(expected.receipt));
  const applied = verification.migrations.map(({ hash, created_at }) => ({
    hash,
    createdAt: Number(created_at),
  }));
  assert.deepEqual(applied, expected.migrations, 'Applied migration hashes and order');
  assert.deepEqual(
    verification.tables.map(({ schema, name }) => schema + '.' + name).sort(),
    expected.tables,
  );
  console.log(
    JSON.stringify({
      status: 'PASS',
      receiptSha256: verification.receiptSha256,
      tables: expected.tables.length,
      migrations: applied.length,
    }),
  );
}

async function main() {
  const mode = process.argv[2];
  if (mode === 'assets') await assets();
  else {
    assert.ok(mode === 'prepare' || mode === 'verify');
    await receipt(mode);
  }
}

if (import.meta.main) {
  await main().catch((error) => {
    const input = process.argv[2] === 'assets' ? 'Web assets' : 'migration fixture';
    console.error('Invalid ' + input + ': ' + (error.code ?? error.name));
    process.exitCode = 1;
  });
}
