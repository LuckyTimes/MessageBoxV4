import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, resolve } from 'node:path';

export const imageReference =
  'golang:1.26.5-bookworm@sha256:53eeac89074db483fdf0ab3be1df32bf6e47562263d2d0d6baa7f26acb4957dd';
export const imageId = 'sha256:53eeac89074db483fdf0ab3be1df32bf6e47562263d2d0d6baa7f26acb4957dd';
export const producer = '.cache/messagebox-v4/MB4-102/resume-20261112/whatsapp/';
export const toolRoot = '.cache/messagebox-v4/MB4-021/resume-20261112-wa/';
export const formatterPath = toolRoot + 'tool-metadata2-1/output/test2json';
export const formatterSha = '7e78cad890a8333c7ff68f2c1b08d72a7faa1b06230431e79af77053f9405ae9';
export const admissionPath =
  'memory/plans/0067-messagebox-v4/execution-run/resume-20261112/MB4-021-WA-execution-admission.json';
export const executionPaths = [
  'messagebox-whatsapp.mk',
  'messagebox-whatsapp.sh',
  'messagebox-whatsapp.mjs',
  'messagebox-whatsapp-admission.mjs',
  'messagebox-whatsapp-inspection.mjs',
  'messagebox-whatsapp-result.mjs',
  'messagebox-whatsapp-selfcheck.mjs',
  'messagebox-whatsapp-entrypoint.sh',
  'messagebox-whatsapp-selfcheck-fixtures.mjs',
].map((name) => 'docker/verification/' + name);
export const supportingPins = Object.freeze({
  [producer + 'metadata1-compiled-bundle.json']:
    'ac1e5df9fa62e6ef4cf794774d3dcafef9b08fdd159574a0684c8cc704f9a4b9',
  [producer + 'wa-list2-listed-bundle.json']:
    'd2a8a805d65c8ad54b240b3a6aff301019f13f7cd8852e954c7fa055653cc93d',
  [producer + 'expected-suite.json']:
    'aa991cb5796633d0f0af898026b186dbf4c300adda7499d18197e0b5d7af3aa8',
  [producer + 'context-manifest.json']:
    '38e63d0098f198edb1b86b8dbc5593daee7256069f887fb58f0828e9d0198a8c',
  ['memory/plans/0067-messagebox-v4/execution-run/resume-20261112/MB4-021-WA-tool-remedy-result.json']:
    'b6c802f3426ee6b3679ce5de5fa8ef7d5e831f52fe8cd713e365970ed0fc6702',
});
const definitions = [
  [
    'root',
    'messagebox/whatsapp',
    35,
    'c9d217d1dc23a759818929c18483ae3fd6f9f0ef47a16dd32b1167cf2a28d3ae',
  ],
  [
    'meowcaller',
    'github.com/purpshell/meowcaller',
    10,
    'e36eac9ca17e8837bbb2cc1acec552be53d5e848db5942b7579a6e6505046590',
  ],
  [
    'relay',
    'github.com/purpshell/meowcaller/relay',
    2,
    '8bc0efd2ac767941deb68e6ec66f7acd9e7a54badcd2f7b19482da3626657ca3',
  ],
];
export function requireValue(value, code) {
  if (!value) throw new Error(code);
}
export function safePath(relative) {
  requireValue(typeof relative === 'string' && relative.length > 0, 'relative-path-required');
  requireValue(
    !relative.startsWith('/') && !relative.split('/').includes('..') && !relative.includes('\0'),
    'unsafe-path',
  );
  const path = resolve(relative);
  requireValue(
    process.cwd() === '/workspace' && path.startsWith('/workspace/'),
    'workspace-escape',
  );
  let parent = path;
  while (!existsSync(parent)) parent = dirname(parent);
  requireValue(
    realpathSync(parent) === parent && !lstatSync(parent).isSymbolicLink(),
    'symbolic-path',
  );
  return path;
}
export function bytes(path) {
  return readFileSync(safePath(path));
}
export function hash(path) {
  return createHash('sha256').update(bytes(path)).digest('hex');
}
export function json(path) {
  return JSON.parse(bytes(path));
}
export function snapshot(paths) {
  return Object.fromEntries(paths.map((path) => [path, hash(path)]));
}
export function ownRoot() {
  const run = process.env.RUN_ID;
  requireValue(
    typeof run === 'string' && /^[A-Za-z0-9][A-Za-z0-9_-]{0,63}$/.test(run),
    'invalid-run',
  );
  return '.cache/messagebox-v4/MB4-021/' + run;
}
function group(file) {
  requireValue(
    typeof file === 'string' && file.startsWith('solutions/whatsapp/'),
    'foreign-case-file',
  );
  if (file.includes('/third_party/meowcaller/relay/')) return 'relay';
  return file.includes('/third_party/meowcaller/') ? 'meowcaller' : 'root';
}
export function profiles() {
  const cases = json(producer + 'expected-suite.json').cases;
  const listed = json(producer + 'wa-list2-listed-bundle.json');
  requireValue(Array.isArray(cases) && cases.length === 47, 'expected-case-count');
  requireValue(
    listed.fullListed === 133 && listed.selectedPresent === 47 && listed.nativeCasesExecuted === 0,
    'listed-stage-required',
  );
  return definitions.map(([key, importPath, count, sha256]) => {
    const expected = cases.filter((item) => group(item.file) === key).map((item) => item.id);
    requireValue(expected.length === count && new Set(expected).size === count, 'case-inventory');
    requireValue(
      expected.every((id) => typeof id === 'string' && /^Test[A-Za-z0-9_]+$/.test(id)),
      'case-name',
    );
    const proof = listed.packages.find((item) => item.package === key);
    requireValue(
      proof?.binarySha256 === sha256 && proof.cleanupAbsent === true,
      'listed-binary-proof',
    );
    requireValue(
      JSON.stringify([...proof.expectedSelectedIds].sort()) ===
        JSON.stringify([...expected].sort()),
      'listed-expected-mismatch',
    );
    return {
      key,
      importPath,
      count,
      sha256,
      expected,
      binary: producer + 'graph3-build-work/' + key + '.test',
      selector: '^(' + expected.join('|') + ')$',
    };
  });
}
export function profile(key) {
  const result = profiles().find((item) => item.key === key);
  requireValue(result !== undefined, 'unknown-package');
  return result;
}
export function validateAdmission(value, purpose) {
  requireValue(value?.schema === 'mb4-021-wa-execution-admission-v1', 'admission-schema');
  requireValue(value.status === 'approved_development_fixture_execution', 'admission-status');
  requireValue(
    Array.isArray(value.purposes) &&
      value.purposes.length > 0 &&
      new Set(value.purposes).size === value.purposes.length,
    'admission-purposes',
  );
  requireValue(
    value.purposes.every((item) => ['run', 'missing-controller-proof-negative'].includes(item)) &&
      value.purposes.includes(purpose),
    'admission-purpose',
  );
  requireValue(
    value.imageId === imageId && value.imageReference === imageReference,
    'admission-image',
  );
  requireValue(
    value.formatterSha256 === formatterSha && value.caseCount === 47,
    'admission-formatter-cases',
  );
  requireValue(
    value.supportingInputs &&
      Object.keys(value.supportingInputs).sort().join('|') ===
        Object.keys(supportingPins).sort().join('|') &&
      Object.entries(supportingPins).every(([path, sha]) => value.supportingInputs[path] === sha),
    'admission-supporting-pins',
  );
  requireValue(
    value.executionInputs &&
      Object.keys(value.executionInputs).sort().join('|') === [...executionPaths].sort().join('|'),
    'admission-harness-keys',
  );
  return value;
}
export function loadAdmission(purpose) {
  const admission = validateAdmission(json(admissionPath), purpose);
  for (const [path, expected] of Object.entries({
    ...supportingPins,
    ...admission.executionInputs,
  })) {
    requireValue(hash(path) === expected, 'admission-input-drift:' + path);
  }
  requireValue(hash(formatterPath) === formatterSha, 'formatter-drift');
  const source = json(producer + 'context-manifest.json');
  requireValue(
    source.sourceCommit === 'c5148946340d06c9549ea3a539daab723c88fad5' &&
      source.files.length === 124,
    'source-manifest',
  );
  const sourcePins = Object.fromEntries(
    source.files.map((item) => [producer + item.path, item.sha256]),
  );
  for (const [path, expected] of Object.entries(sourcePins))
    requireValue(hash(path) === expected, 'source-drift:' + path);
  const packages = profiles();
  for (const item of packages) requireValue(hash(item.binary) === item.sha256, 'binary-drift');
  const image = json(toolRoot + 'tool-metadata2-1/image-inspect.json')[0];
  requireValue(
    image.Id === imageId && image.Architecture === 'amd64' && image.Os === 'linux',
    'image-metadata',
  );
  const all = [
    ...executionPaths,
    ...Object.keys(supportingPins),
    ...Object.keys(sourcePins),
    ...packages.map((item) => item.binary),
    formatterPath,
    admissionPath,
    toolRoot + 'tool-metadata2-1/image-inspect.json',
  ];
  return { admission, packages, imageEnv: image.Config.Env, hashes: snapshot(all) };
}
