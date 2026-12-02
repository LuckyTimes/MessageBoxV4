import {
  executeBrowser,
  validateAuthFixture,
  probeRuntimeMetadata,
} from './messagebox-browser-execution.mjs';
import { approvedBrowserSpecs } from './messagebox-browser-specs.mjs';
import { sourceSnapshot as captureSource } from './messagebox-provenance.mjs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { readFileSync, readlinkSync, realpathSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
function probeAdmission(runtime) {
  const { chromium, digest } = runtime;
  const executable = realpathSync(chromium.executablePath());
  if (!executable.startsWith('/ms-playwright/chromium-1248/'))
    throw new Error('Unexpected executable');
  const admissionBytes = readFileSync(
    'memory/plans/0067-messagebox-v4/execution-run/admissions/MB4-009-browser-r6/admission.json',
  );
  const admissionSha256 = createHash('sha256').update(admissionBytes).digest('hex');
  if (admissionSha256 !== '480f9ae93c06ef21beebe0513b5d3be37b016b9876af970f8b36a23c9fa5cf62')
    throw new Error('Runtime admission changed');
  const admitted = JSON.parse(admissionBytes).facts;
  const binarySha256 = createHash('sha256').update(readFileSync(executable)).digest('hex');
  if (
    binarySha256 !== admitted.observedBinarySha256From021 ||
    digest !== admitted.installedManifest ||
    executable !== admitted.observedBinaryFrom021
  )
    throw new Error('Runtime provenance mismatch');
  return { ...runtime, executable, admitted, admissionSha256 };
}
async function inspectProbeBrowser(browser, facts) {
  const { browsersPath, admitted, executable, digest, admissionSha256 } = facts;
  const expectedVersion = JSON.parse(readFileSync(browsersPath, 'utf8')).browsers.find(
    (entry) => entry.name === 'chromium',
  ).browserVersion;
  if (
    expectedVersion !== admitted.npmExpectedChromium ||
    browser.version() !== admitted.imageEmbeddedExpectedChromium
  )
    throw new Error(
      'Browser version mismatch: expected ' + expectedVersion + ', observed ' + browser.version(),
    );
  const cdp = await browser.newBrowserCDPSession();
  const processes = await cdp.send('SystemInfo.getProcessInfo');
  const processId = processes.processInfo.find((entry) => entry.type === 'browser')?.id;
  if (!Number.isSafeInteger(processId)) throw new Error('Missing browser PID');
  const launchedExecutable = readlinkSync('/proc/' + processId + '/exe');
  if (launchedExecutable !== executable) throw new Error('Launched executable mismatch');
  await cdp.detach();
  const page = await browser.newPage();
  await page.setContent('<title>MessageBox synthetic probe</title>');
  if ((await page.title()) !== 'MessageBox synthetic probe') throw new Error('Probe failed');
  return {
    status: 'PASS',
    layer: 'image-preflight-only',
    node: process.version,
    browser: browser.version(),
    executable,
    sha256: createHash('sha256').update(readFileSync(executable)).digest('hex'),
    manifestSha256: digest,
    npmExpectedVersion: expectedVersion,
    admittedRuntimeVersion: admitted.imageEmbeddedExpectedChromium,
    admissionSha256,
    derivedImage: admitted.derivedImage,
    processId,
    launchedExecutable,
  };
}
async function probeImage() {
  const facts = probeAdmission(probeRuntimeMetadata());
  const browser = await facts.chromium.launch({
    executablePath: facts.executable,
    chromiumSandbox: true,
    headless: true,
  });
  try {
    const result = await inspectProbeBrowser(browser, facts);
    writeFileSync(resolve(facts.output, 'image-probe.json'), JSON.stringify(result, null, 2));
  } finally {
    await browser.close();
  }
}
if (process.argv[2] === 'image-probe') {
  try {
    await probeImage();
    process.exit(0);
  } catch (error) {
    process.stderr.write(String(error) + '\n');
    process.exit(1);
  }
}

function collectSpecs(suites) {
  return suites.flatMap((suite) => [...(suite.specs ?? []), ...collectSpecs(suite.suites ?? [])]);
}
function hash(path) {
  return createHash('sha256').update(readFileSync(path)).digest('hex');
}
function validateRuntime() {
  const proof = JSON.parse(
    readFileSync('.cache/messagebox-v4/MB4-021/image-probe-r6/image-probe.json', 'utf8'),
  );
  if (
    proof.status !== 'PASS' ||
    proof.admissionSha256 !== '480f9ae93c06ef21beebe0513b5d3be37b016b9876af970f8b36a23c9fa5cf62' ||
    proof.browser !== '156.0.8078.80'
  )
    throw new Error('Runtime launch admission missing');
  if (hash(proof.executable) !== proof.sha256) throw new Error('Browser binary drift');
  const testRequire = createRequire(
    createRequire(resolve('apps/web/package.json')).resolve('@playwright/test'),
  );
  const coreRequire = createRequire(testRequire.resolve('playwright'));
  const corePackage = coreRequire.resolve('playwright-core/package.json');
  if (
    JSON.parse(readFileSync(corePackage, 'utf8')).version !== '1.64.1' ||
    hash(resolve(corePackage, '../browsers.json')) !== proof.manifestSha256
  )
    throw new Error('Browser package drift');
}
function runDirectoryOutput(directory) {
  if (
    !/^\.cache\/messagebox-v4\/(?:MB4-\d{3}\/[a-zA-Z0-9_-]+|MB4-059\/orca-continuation\/browser[0-9]+)$/.test(
      directory ?? '',
    )
  )
    throw new Error('Invalid browser run directory');
  const output = resolve(directory);
  if (realpathSync(output) !== output) throw new Error('Symlinked run root');
  return output;
}
function prepareBrowser() {
  const directory = process.env.MB4_RUN_DIR;
  const output = runDirectoryOutput(directory);
  const fixture = JSON.parse(readFileSync(resolve(output, 'fixture-manifest.json'), 'utf8'));
  if (
    fixture.synthetic !== true ||
    !['http://web:8080', 'http://web-dev:5173'].includes(fixture.origin) ||
    !/^sha256:[a-f0-9]{64}$/.test(fixture.apiImage ?? '') ||
    !/^sha256:[a-f0-9]{64}$/.test(fixture.webImage ?? '')
  )
    throw new Error('Unverified synthetic fixture');
  const file = process.env.F;
  if (!approvedBrowserSpecs.includes(file)) throw new Error('Unapproved browser spec');
  validateAuthFixture(file, fixture);
  return { output, fixture, file, ...configureFixture(fixture, file, directory) };
}
function configureFixture(fixture, file, directory) {
  const env = { ...process.env, MB4_BASE_URL: fixture.origin };
  for (const name of [
    'NODE_OPTIONS',
    'MB4_FIXTURE_MODE',
    'MESSAGEBOX_REALTIME_SEED',
    'MB4_FIXTURE_RUN_ID',
    'MB4_FIXTURE_CLOCK',
  ])
    Reflect.deleteProperty(env, name);
  const args = [
    'test',
    file,
    '--config=apps/web/playwright.config.ts',
    '--project=chromium',
    '--reporter=json',
  ];
  if (Object.hasOwn(fixture, 'fixtureHarness')) {
    const input = fixture.fixtureHarness;
    if (
      !input ||
      input.version !== 'mb4-fixture-inputs-v1' ||
      input.seed !== 'MB4-D10-1' ||
      input.clockOrigin !== '2026-01-01T00:00:00.000Z' ||
      file !== 'apps/web/test/browser/messagebox-harness.spec.ts'
    )
      throw new Error('Invalid explicit realtime fixture seed/mode');
    Object.assign(env, {
      MB4_FIXTURE_MODE: input.version,
      MESSAGEBOX_REALTIME_SEED: input.seed,
      MB4_FIXTURE_RUN_ID: directory.split('/').at(-1),
      MB4_FIXTURE_CLOCK: input.clockOrigin,
    });
    args.push('--grep=synthetic transport fixture inputs');
  }
  return { env, args };
}
function sourceSnapshot(file) {
  const paths = [
    'apps/web/src/main.tsx',
    'apps/web/index.html',
    'apps/web/vite.config.ts',
    'apps/web/package.json',
    'pnpm-lock.yaml',
    'apps/web/src/shared/ui/Dialog.tsx',
    'apps/web/test/browser/context-harness.html',
    'apps/web/test/browser/messagebox-fixtures.ts',
    'apps/web/playwright.config.ts',
    'docker/verification/messagebox-browser.mjs',
    ...(file === 'apps/web/test/browser/media-delivery.spec.ts'
      ? [
          'apps/web/test/browser/media-delivery-harness.html',
          'apps/web/test/browser/media-delivery-harness.ts',
          'docker/verification/messagebox-browser-specs.mjs',
        ]
      : []),
    file,
  ];
  return captureSource(process.cwd(), paths).hashes;
}
function summarizeBrowser(execution) {
  const { child, selection, results } = execution;
  const specs = collectSpecs(results.suites);
  const cases = specs.flatMap((spec) => spec.tests);
  const passed = cases.filter(
    (test) =>
      test.status === 'expected' &&
      test.results.length === 1 &&
      test.results[0].status === 'passed',
  ).length;
  const sameIds =
    selection
      .map((spec) => spec.id)
      .sort()
      .join('\n') ===
    specs
      .map((spec) => spec.id)
      .sort()
      .join('\n');
  const gate =
    child.status === 0 &&
    !child.signal &&
    passed === selection.length &&
    sameIds &&
    !results.errors?.length;
  return {
    status: gate ? 'PASS' : 'FAIL',
    selected: selection.length,
    executed: cases.length,
    passed,
    childExit: child.status,
    signal: child.signal,
    selectedNames: selection.map((spec) => spec.title),
  };
}
function browserRun() {
  const run = prepareBrowser();
  validateRuntime();
  const before = sourceSnapshot(run.file);
  const execution = executeBrowser(run);
  const summary = summarizeBrowser(execution);
  const after = sourceSnapshot(run.file);
  const drift = Object.keys(before).filter((path) => before[path] !== after[path]);
  if (drift.length) summary.status = 'FAIL';
  Object.assign(summary, {
    fixture: run.fixture,
    workspaceSourceHashes: before,
    drift,
    testedSource: run.fixture.fixtureHarness
      ? 'harness inputs only; no product transport'
      : run.fixture.origin === 'http://web-dev:5173'
        ? 'workspace source'
        : 'immutable production images; workspace hashes not image inputs',
    specSha256: before[run.file],
  });
  writeFileSync(resolve(run.output, 'browser-summary.json'), JSON.stringify(summary, null, 2));
  if (summary.status !== 'PASS') throw new Error('Browser gate failed');
}
if (process.argv[2] === 'browser') {
  try {
    browserRun();
    process.exit(0);
  } catch (error) {
    process.stderr.write(
      process.env.F === 'apps/web/test/browser/local-auth-navigation.spec.ts'
        ? 'Auth browser failed; detail omitted\n'
        : String(error) + '\n',
    );
    process.exit(1);
  }
}
