import { persistAuthLayouts } from './messagebox-local-auth-layouts.mjs';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { dirname, resolve } from 'node:path';

const ownSpec = 'apps/web/test/browser/local-auth-navigation.spec.ts';
function collect(suites) {
  return suites.flatMap((suite) => [...(suite.specs ?? []), ...collect(suite.suites ?? [])]);
}
function digest(value) {
  return createHash('sha256').update(value).digest('hex');
}
const authTitles = new Set(
  [
    'real cookie restore login logout',
    'fresh workspace login keeps only the new organization',
    'invalid password remains closed',
    'wrong origin is rejected',
    'repeated submit sends one real login',
    'controlled pending close compensates native login',
    'controlled logout uncertainty hides before reload',
    'native history canonicalization stays closed after logout',
    'real guarded revoke rejects restore',
    'real guarded suspend rejects restore',
    ...[320, 375, 768, 1024, 1440].map((width) => 'keyboard navigation at ' + String(width)),
  ].map((title) => 'local-auth: ' + title),
);
function ownTitle(value) {
  if (!authTitles.has(value)) throw new Error('Unsafe auth case title');
  return value;
}
function status(value) {
  if (value === undefined) return undefined;
  if (
    ![
      'expected',
      'unexpected',
      'skipped',
      'flaky',
      'passed',
      'failed',
      'timedOut',
      'interrupted',
    ].includes(value)
  )
    throw new Error('Invalid result status');
  return value;
}
function projectSpecs(suites) {
  return collect(suites).map((spec) => ({
    idDigest: digest(spec.id),
    title: ownTitle(spec.title),
    tests: spec.tests.map((test) => ({
      status: status(test.status),
      results: test.results.map((result) => ({
        status: status(result.status),
        duration: Number.isFinite(result.duration) && result.duration >= 0 ? result.duration : null,
        errorPresent: Boolean(result.error || result.errors?.length),
      })),
    })),
  }));
}
function parsed(text) {
  try {
    return JSON.parse(text);
  } catch {
    throw new Error('Auth reporter returned invalid JSON; detail omitted');
  }
}
function childRun(cli, run, list) {
  return spawnSync(process.execPath, [cli, ...run.args, ...(list ? ['--list'] : [])], {
    env: run.env,
    encoding: 'utf8',
    timeout: list ? 60000 : 120000,
    ...(list ? {} : { maxBuffer: 8 * 1024 * 1024 }),
  });
}
function focusedAuthRun(run) {
  const focus = run.env.MB4_AUTH_FOCUS ?? '';
  if (!['', 'controlled-two', 'workspace-one'].includes(focus))
    throw new Error('Unknown auth recovery selection');
  const args = [...run.args, '--max-failures=1'];
  if (focus === 'controlled-two')
    args.push(
      '--grep',
      'local-auth: (repeated submit sends one real login|controlled pending close compensates native login)$',
    );
  if (focus === 'workspace-one')
    args.push('--grep', 'local-auth: fresh workspace login keeps only the new organization$');
  return { ...run, args };
}
function executeAuth(cli, run) {
  const focused = focusedAuthRun(run);
  const inventory = childRun(cli, focused, true);
  if (inventory.status !== 0) throw new Error('Auth inventory failed; detail omitted');
  const listed = parsed(inventory.stdout);
  const selection = collect(listed.suites);
  if (!selection.length) throw new Error('Empty auth selection');
  const projected = projectSpecs(listed.suites);
  writeFileSync(resolve(run.output, 'browser-selection.json'), JSON.stringify(projected));
  const child = childRun(cli, focused, false);
  const results = parsed(child.stdout);
  writeFileSync(
    resolve(run.output, 'browser-results.json'),
    JSON.stringify({
      suites: projectSpecs(results.suites),
      errorPresent: Boolean(results.errors?.length),
      childExit: child.status,
      childSignal: child.signal,
    }),
  );
  persistAuthLayouts(results.suites, run.output);
  writeFileSync(
    resolve(run.output, 'browser-stderr.log'),
    JSON.stringify({
      present: Boolean(child.stderr),
      detail: 'Auth stderr content omitted before persistence',
    }),
  );
  return { child, selection, results };
}
export function validateAuthFixture(file, fixture) {
  if (file !== ownSpec) return;
  if (fixture.origin !== 'http://web:8080') throw new Error('Auth fixture origin rejected');
  if (Object.keys(fixture).sort().join(',') !== 'apiImage,origin,synthetic,webImage')
    throw new Error('Auth manifest fields rejected');
}
export function executeBrowser(run) {
  const cli = resolve('apps/web/node_modules/@playwright/test/cli.js');
  if (run.file === ownSpec) return executeAuth(cli, run);
  const inventory = childRun(cli, run, true);
  if (inventory.status !== 0) throw new Error('Browser inventory failed');
  writeFileSync(resolve(run.output, 'browser-selection.json'), inventory.stdout);
  const selection = collect(JSON.parse(inventory.stdout).suites);
  if (!selection.length) throw new Error('Empty browser selection');
  const child = childRun(cli, run, false);
  writeFileSync(resolve(run.output, 'browser-results.json'), child.stdout ?? '');
  writeFileSync(resolve(run.output, 'browser-stderr.log'), child.stderr ?? '');
  return { child, selection, results: JSON.parse(child.stdout) };
}
function copyPublic(root, name) {
  const source = resolve(name);
  if (realpathSync(source) !== source) throw new Error('Symlinked public source');
  if (statSync(source).isDirectory()) {
    for (const entry of readdirSync(source)) copyPublic(root, name + '/' + entry);
    return;
  }
  const target = resolve(root, name);
  mkdirSync(dirname(target), { recursive: true });
  cpSync(source, target, { errorOnExist: true, force: false });
}
function preparePublicMountTargets(root) {
  const ownRun = '.cache/messagebox-v4/MB4-068/' + process.env.C_RUN_ID;
  if (
    !/^c068_[a-z0-9_]{1,32}$/.test(process.env.C_RUN_ID ?? '') ||
    process.env.MB4_RUN_DIR !== ownRun
  )
    throw new Error('Public run binding rejected');
  for (const target of [
    'node_modules',
    'apps/web/node_modules',
    'packages/contracts/node_modules',
    ownRun,
  ])
    mkdirSync(resolve(root, target), { recursive: true });
}
export function preparePublicRoot() {
  const secret = process.env.C_SECRET_DIR;
  if (!/^\.cache\/messagebox-v4\/MB4-068\/controller-c068_[a-z0-9_]{1,32}$/.test(secret ?? ''))
    throw new Error('Controller directory rejected');
  if (secret !== '.cache/messagebox-v4/MB4-068/controller-' + process.env.C_RUN_ID)
    throw new Error('Public controller binding rejected');
  if (realpathSync(secret) !== resolve(secret)) throw new Error('Symlinked controller directory');
  const root = resolve(secret, 'public-root');
  if (existsSync(root)) throw new Error('Public projection already exists');
  mkdirSync(root, { mode: 0o700 });
  const paths = [
    'package.json',
    'pnpm-lock.yaml',
    'tsconfig.base.json',
    'apps/web/package.json',
    'apps/web/index.html',
    'apps/web/vite.config.ts',
    'apps/web/playwright.config.ts',
    'apps/web/src',
    'packages/contracts/package.json',
    'packages/contracts/src',
    'packages/contracts/dist',
    'apps/web/test/browser/context-harness.html',
    'apps/web/test/browser/messagebox-fixtures.ts',
    ownSpec,
    'apps/web/test/browser/local-auth-browser-fixture.ts',
    'docker/verification/messagebox-runners.sh',
    'docker/verification/messagebox-browser.mjs',
    'docker/verification/messagebox-browser-specs.mjs',
    'docker/verification/messagebox-provenance.mjs',
    'docker/verification/messagebox-browser-execution.mjs',
    'docker/verification/messagebox-local-auth-layouts.mjs',
    '.cache/messagebox-v4/MB4-021/image-probe-r6/image-probe.json',
  ];
  for (const name of paths) copyPublic(root, name);
  preparePublicMountTargets(root);
  writeFileSync(
    resolve(secret, 'projection-proof.json'),
    JSON.stringify({
      paths,
      excludes: ['canonical fixture', 'controller state', 'API env', 'private home', '.env'],
    }),
  );
}
if (process.argv[2] === 'prepare-public') preparePublicRoot();

export function probeRuntimeMetadata() {
  const directory = process.env.MB4_RUN_DIR;
  if (
    !/^\.cache\/messagebox-v4\/(?:MB4-\d{3}\/[a-zA-Z0-9_-]+|MB4-059\/orca-continuation\/browser[0-9]+)$/.test(
      directory ?? '',
    )
  )
    throw new Error('Invalid probe directory');
  const output = resolve(process.cwd(), directory);
  if (realpathSync(output) !== output) throw new Error('Symlinked probe root');
  if (
    process.version !== 'v26.13.0' ||
    process.execPath !== '/opt/messagebox-node/bin/node' ||
    process.getuid() === 0
  )
    throw new Error('Unexpected browser runtime');
  const webRequire = createRequire(resolve('apps/web/package.json'));
  const testRequire = createRequire(webRequire.resolve('@playwright/test'));
  const playwrightRequire = createRequire(testRequire.resolve('playwright'));
  const metadata = JSON.parse(
    readFileSync(playwrightRequire.resolve('playwright-core/package.json'), 'utf8'),
  );
  if (metadata.version !== '1.64.1') throw new Error('Playwright mismatch');
  const browsersPath = resolve(
    playwrightRequire.resolve('playwright-core/package.json'),
    '../browsers.json',
  );
  const digest = createHash('sha256').update(readFileSync(browsersPath)).digest('hex');
  if (digest !== '2cfd419f71ac6475d81e1301fa86c34cf2a2a6bae2a0da4b5a2b18310216b6bf') {
    throw new Error('Browser revision manifest mismatch: ' + digest);
  }
  const { chromium } = testRequire('playwright');
  return { output, chromium, browsersPath, digest };
}
