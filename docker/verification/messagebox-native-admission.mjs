import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { telegramDerivedRefs } from './messagebox-native-derived.mjs';

const producerRoot = '.cache/messagebox-v4/MB4-102/ssh-resume-20261111/derived-fixtures/';
const admissionRoot = 'memory/plans/0067-messagebox-v4/execution-run/ssh-resume-20261111/';
const profiles = Object.freeze({
  telegram: Object.freeze({
    family: 'telegram',
    caseCount: 95,
    productScope: 'derived95-store-owned-WS',
    image: 'sha256:be62084023abf79dfde5f687ea52d224290ea5540618c95bf76d3126553dafb3',
    bundle: producerRoot + 'telegram-r3-store-fixture/bundle.json',
    bundleSha: '924657bea167cda3cedaedb8429871d2b63a3c009a657d15daa81e3a30bfcfe4',
    configSha: '42646d2e438bb5a2814411985a97a11b4bcb016efa0a532a00d528b8b18646c4',
    fixtureSha: '72c65f6dc1105668326d78828b7089582adb56438b87108a78147096515e292b',
    suiteSha: 'f0061c4c8df77d553a44c18206dbcbbbca0331067a8bbb26620f0dc467a2119f',
    producerMakeSha: 'e25cba6914c37725c0984031a0b961bd16712942684e31966d4a24fa10f6662f',
    producerMakeSnapshot:
      '.cache/messagebox-v4/MB4-021/ssh-resume-20261111/readiness/producer-Makefile-e25cba.mk',
    admission: admissionRoot + 'MB4-021-TG-execution-admission.json',
    admissionSchema: 'mb4-021-tg-execution-admission-v1',
    bundleSchema: 'mb4-tg-native-fixture-bundle-v1',
  }),
  max: Object.freeze({
    family: 'max',
    caseCount: 22,
    productScope: 'frozen22-selected-MAX-tests-only',
    image: 'sha256:6fc9d0f53ea5c88f7b218598976d8b7c858ce05a68a9cda2182d61d9c0f000bd',
    bundle: producerRoot + 'max/bundle.json',
    bundleSha: 'baa60c5ae200fdee5eaf5d4b036b29cdedeae84099bb5e3a589f0a9bc0663b9c',
    configSha: 'b5892f8f00060430d81874d97e4c9399cf7a0b556809a22dec2312982dea512c',
    fixtureSha: '33fc0558588d628b7eaa8a009919b2f9cdedf1a5e2b6836b32ba4e2d96556a8b',
    suiteSha: 'aa5537cc16140849a4ff2a16c84030be5340876f0c24030c38598a1435cbd53c',
    sourceInventorySha: '850eb88d7c0615455389d5aaac50707e2e5b13df19b01334a16d36b42f321ea2',
    admission: admissionRoot + 'MB4-021-MAX-execution-admission.json',
    admissionSchema: 'mb4-021-max-execution-admission-v1',
    bundleSchema: 'mb4-max-native-fixture-bundle-v1',
  }),
});
export function selectProfile(family) {
  requireValue(
    typeof family === 'string' && Object.hasOwn(profiles, family),
    'finite-profile-required',
  );
  return profiles[family];
}
export const pins = selectProfile(process.env.MB4_NATIVE_PROFILE);
export const executionPaths = Object.freeze([
  'Makefile',
  'docker/verification/messagebox-native.mk',
  'docker/verification/messagebox-native.mjs',
  'docker/verification/messagebox-native-admission.mjs',
  'docker/verification/messagebox-native-derived.mjs',
  'docker/verification/messagebox-native-inspection.mjs',
  'docker/verification/messagebox-native-result.mjs',
  'docker/verification/messagebox-native-selfcheck.mjs',
  'docker/verification/messagebox-native-telegram.sh',
  'docker/verification/messagebox-runners.sh',
  'docker/verification/messagebox-canonical.mjs',
]);
export function requireValue(value, code) {
  if (!value) throw new Error(code);
}
export function safePath(relative) {
  requireValue(
    typeof relative === 'string' &&
      !relative.startsWith('/') &&
      !relative.split('/').includes('..'),
    'unsafe-relative-path',
  );
  const path = resolve(relative);
  requireValue(path.startsWith('/workspace/'), 'workspace-escape');
  let parent = path;
  while (!existsSync(parent)) parent = resolve(parent, '..');
  requireValue(
    realpathSync(parent) === parent && !lstatSync(parent).isSymbolicLink(),
    'symbolic-input',
  );
  return path;
}
export function bytes(relative) {
  return readFileSync(safePath(relative));
}
export function hash(relative) {
  return createHash('sha256').update(bytes(relative)).digest('hex');
}
export function json(relative) {
  return JSON.parse(bytes(relative));
}
function producerPath(path) {
  requireValue(typeof path === 'string' && path.startsWith('prog/'), 'producer-path');
  return path.slice(5);
}
export function ownRoot() {
  requireValue(realpathSync(process.cwd()) === '/workspace', 'workspace-required');
  requireValue(/^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(process.env.RUN_ID ?? ''), 'invalid-run');
  return '.cache/messagebox-v4/MB4-021/' + process.env.RUN_ID;
}
export function snapshot(paths) {
  return Object.fromEntries(paths.map((path) => [path, hash(path)]));
}
export function normalizeBundle(bundle) {
  requireValue(bundle.schema === pins.bundleSchema, 'bundle-family');
  return {
    ...bundle,
    image: {
      ...bundle.image,
      config: pins.family === 'max' ? bundle.entrypoint.config : bundle.image.config,
      dockerfile: pins.family === 'max' ? bundle.image.dockerfileSnapshot : bundle.image.dockerfile,
    },
    entrypoint: {
      ...bundle.entrypoint,
      runtimeEntrypointSource:
        pins.family === 'max'
          ? bundle.entrypoint.fixture
          : bundle.entrypoint.runtimeEntrypointSource,
    },
  };
}
function historicalInputs(admission, bundle) {
  const expected =
    pins.family === 'telegram'
      ? { make: { path: pins.producerMakeSnapshot, sha256: pins.producerMakeSha } }
      : Object.fromEntries(
          [
            ['dockerfileSnapshot', bundle.image.dockerfile],
            ['requirements', bundle.dependencyInputs.requirements],
          ].map(([key, item]) => [key, { path: producerPath(item.path), sha256: item.sha256 }]),
        );
  const supplied =
    pins.family === 'telegram'
      ? { make: admission.historicalProducerMake }
      : admission.historicalProducerInputs;
  requireValue(
    Object.keys(supplied).length === Object.keys(expected).length,
    'historical-profile-keys',
  );
  for (const [key, item] of Object.entries(expected)) {
    requireValue(
      supplied[key]?.path === item.path && supplied[key]?.sha256 === item.sha256,
      'historical-profile',
    );
    requireValue(hash(item.path) === item.sha256, 'historical-input-drift');
  }
  return Object.values(expected).map((item) => item.path);
}
export function admitProfile(admission, bundle) {
  requireValue(
    admission.family === pins.family &&
      JSON.stringify(admission.purposes) ===
        JSON.stringify(['collect', 'run', 'missing-controller-proof-negative']),
    'admission-purpose',
  );
  requireValue(
    admission.schema === pins.admissionSchema &&
      admission.status === 'approved_development_fixture_execution',
    'admission-unapproved',
  );
  requireValue(
    admission.imageId === pins.image && admission.bundleSha256 === pins.bundleSha,
    'admission-image',
  );
  requireValue(
    admission.configSha256 === pins.configSha &&
      admission.fixtureSha256 === pins.fixtureSha &&
      admission.suiteSha256 === pins.suiteSha,
    'admission-fixture',
  );
  requireValue(
    admission.sourceManifestSha256 === bundle.entrypoint.sourceManifestSha256,
    'source-manifest',
  );
  if (pins.family === 'max')
    requireValue(admission.sourceInventorySha256 === pins.sourceInventorySha, 'source-inventory');
  requireValue(
    Object.keys(admission.executionInputs).length === executionPaths.length,
    'execution-profile-keys',
  );
  for (const path of executionPaths)
    requireValue(admission.executionInputs[path] === hash(path), 'execution-input-drift');
}
function immutableSources(bundle, derived) {
  const immutable = [
    bundle.image.dockerfile,
    bundle.image.inspect,
    bundle.image.config,
    bundle.entrypoint.runtimeEntrypointSource,
    bundle.entrypoint.expectedSuite,
    bundle.entrypoint.denyStatus,
    ...derived,
  ];
  const sources = {};
  for (const item of immutable) {
    const path = producerPath(item.path);
    requireValue(hash(path) === item.sha256, 'producer-input-drift');
    sources[path] = item.sha256;
  }
  const configPath = producerPath(bundle.image.config.path);
  const context = dirname(configPath),
    config = json(configPath);
  for (const [relative, expected] of Object.entries(config.files)) {
    const path = context + '/' + relative;
    requireValue(hash(path) === expected, 'frozen-context-drift');
    sources[path] = expected;
  }
  const receipt = context + '/fixture-config.sha256';
  requireValue(bytes(receipt).toString('utf8').trim() === pins.configSha, 'config-receipt-drift');
  sources[receipt] = hash(receipt);
  return sources;
}
function producerProfile(bundle) {
  requireValue(
    bundle.image.id === pins.image &&
      bundle.image.config.sha256 === pins.configSha &&
      bundle.entrypoint.runtimeEntrypointSource.sha256 === pins.fixtureSha &&
      bundle.entrypoint.expectedSuite.sha256 === pins.suiteSha,
    'bundle-profile',
  );
  const suite = json(producerPath(bundle.entrypoint.expectedSuite.path)),
    expected = suite.ids;
  requireValue(suite.family === pins.family, 'suite-family');
  if (pins.family === 'max')
    requireValue(suite.sourceInventorySha256 === pins.sourceInventorySha, 'suite-source-inventory');
  requireValue(
    Array.isArray(expected) &&
      expected.length === pins.caseCount &&
      new Set(expected).size === pins.caseCount &&
      expected.every((id) => typeof id === 'string'),
    'finite-expected-inventory',
  );
  const image = json(producerPath(bundle.image.inspect.path));
  requireValue(
    image.length === 1 &&
      image[0].Id === pins.image &&
      image[0].Architecture === 'amd64' &&
      image[0].Os === 'linux',
    'image-metadata',
  );
  return { expected: [...expected].sort(), imageEnv: image[0].Config.Env };
}
export function loadAdmission() {
  requireValue(hash(pins.bundle) === pins.bundleSha, 'bundle-drift');
  const bundle = normalizeBundle(json(pins.bundle)),
    admission = json(pins.admission);
  admitProfile(admission, bundle);
  const derived = pins.family === 'telegram' ? telegramDerivedRefs(bundle, admission) : [];
  const sources = immutableSources(bundle, derived),
    profile = producerProfile(bundle);
  const paths = [
    ...executionPaths,
    pins.admission,
    pins.bundle,
    ...historicalInputs(admission, bundle),
    ...Object.keys(sources),
  ];
  return { ...profile, hashes: snapshot([...new Set(paths)]) };
}
