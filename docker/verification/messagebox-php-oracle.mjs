import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { classifyRunner } from './messagebox-canonical.mjs';

const image =
  'docker.io/library/php@sha256:d3a60f0f036cc0a408f0a5c63f58bf68557180a8fb5d2d8049d222139054d810';
const fixture = '.cache/messagebox-v4/MB4-025/email-oracle/';
const plan = 'memory/plans/0067-messagebox-v4/execution-run/';
const admissionPath = plan + 'admissions/MB4-009-php-r7/admission.json';
const reviewPath = plan + 'results/MB4-009-php-native-review.json';
const domainPath = 'apps/api/src/modules/identity/domain/membership-email.ts';
const hash = (path) => createHash('sha256').update(readFileSync(path)).digest('hex');
const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const write = (path, value) => writeFileSync(path, JSON.stringify(value, null, 2) + '\n');
assert.equal(realpathSync(process.cwd()), '/workspace');
assert.match(process.env.RUN_ID ?? '', /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/);
const destination = resolve('.cache/messagebox-v4/MB4-021', process.env.RUN_ID);
for (let path = destination; path !== '/workspace'; path = dirname(path)) {
  if (existsSync(path)) assert.equal(realpathSync(path), path, 'Symlinked output');
}
const paths = [
  fixture + 'oracle.php',
  fixture + 'cases.json',
  admissionPath,
  reviewPath,
  domainPath,
  'docker/verification/messagebox-php-oracle.mjs',
  'docker/verification/messagebox-canonical.mjs',
  'Makefile',
];
for (const path of paths) assert.equal(realpathSync(path), resolve(path), 'Symlinked input');
const admission = json(admissionPath);
assert.equal(admission.status, 'accepted_narrow_oracle');
assert.equal(admission.image, image);
assert.equal(admission.platform, 'linux/amd64');
assert.equal(hash(reviewPath), admission.reviewSha256);
const review = json(reviewPath);
for (const file of ['oracle.php', 'cases.json'])
  assert.equal(hash(fixture + file), review.evidence['prog/' + fixture + file]);
const cases = json(fixture + 'cases.json');
assert.ok(
  Array.isArray(cases) && cases.length > 0 && cases.every((item) => typeof item === 'string'),
);
const mode = process.argv[2];
if (mode === 'prepare') {
  mkdirSync(dirname(destination), { recursive: true });
  mkdirSync(destination);
  write(resolve(destination, 'manifest.json'), {
    image,
    platform: 'linux/amd64',
    seed: 'MB4-D10-1',
    runId: process.env.RUN_ID,
    selected: cases.length,
    startedAt: new Date().toISOString(),
    sourceHashes: Object.fromEntries(paths.map((path) => [path, hash(path)])),
    scope: 'synthetic FILTER_VALIDATE_EMAIL reference only; no V3 app replay',
  });
} else if (mode === 'finalize') {
  const manifest = json(resolve(destination, 'manifest.json'));
  const stdout = readFileSync(resolve(destination, 'stdout.json'), 'utf8');
  const stderr = readFileSync(resolve(destination, 'stderr.log'), 'utf8');
  const exitText = readFileSync(resolve(destination, 'exit-code.txt'), 'utf8').trim();
  const exit = /^\d+$/.test(exitText) ? Number(exitText) : null;
  const drift = Object.keys(manifest.sourceHashes).filter(
    (path) => hash(path) !== manifest.sourceHashes[path],
  );
  let oracle = {};
  let malformed = false;
  let mismatches = [];
  try {
    oracle = JSON.parse(stdout);
    assert.equal(oracle.php, '8.5.12');
    assert.equal(oracle.pcre, '10.44 2024-06-07');
    assert.equal(oracle.cases.length, cases.length);
    assert.ok(
      oracle.cases.every(
        (item, i) => item.email === cases[i] && typeof item.accepted === 'boolean',
      ),
    );
    const { isMembershipCreationEmail } = await import('../../' + domainPath);
    mismatches = oracle.cases.flatMap((item, index) =>
      isMembershipCreationEmail(item.email) === item.accepted ? [] : [index],
    );
  } catch {
    malformed = true;
  }
  const classification = classifyRunner({
    exit,
    stdout,
    stderr,
    timedOut: exit === 124 || exit === 137,
    malformed: malformed || drift.length > 0,
    executed: malformed ? 0 : oracle.cases.length,
    skipped: 0,
    failed: mismatches.length,
  });
  const result = {
    ...classification,
    scope: manifest.scope,
    image,
    selected: cases.length,
    executed: malformed ? 0 : oracle.cases.length,
    mismatches,
    drift,
    rawExit: exit,
    php: oracle.php,
    pcre: oracle.pcre,
    node: process.version,
    sourceHashes: manifest.sourceHashes,
    outputHashes: {
      stdout: hash(resolve(destination, 'stdout.json')),
      stderr: hash(resolve(destination, 'stderr.log')),
    },
    finishedAt: new Date().toISOString(),
  };
  write(resolve(destination, 'summary.json'), result);
  process.stdout.write(JSON.stringify(result) + '\n');
  if (result.status !== 'PASS') process.exitCode = 1;
} else throw new Error('Exact prepare/finalize mode required');
