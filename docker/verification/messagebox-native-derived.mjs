const root =
  'prog/.cache/messagebox-v4/MB4-102/ssh-resume-20261111/derived-fixtures/telegram-r3-store-fixture/';
const label = 'derived95-store-owned-WS';
const ancestry = 'a92c9cd1c4d1f813722e1516eea566103d42e3fcb9bdd4f7bb5b04cefd6bb883';
const descriptors = Object.freeze({
  derivedSourceManifest: {
    path: root + 'derived-source-manifest.json',
    sha256: 'bb1017f8b2b87ee9b76e625c5f2ac80d7a6f97381ece280c626a70b24f223aac',
  },
  mapping: {
    path: root + 'original-to-derived-mapping.json',
    sha256: 'bf00dba3d6d4f92301da0a1182895261442c9d71b78e179985c0e8efa786eb2e',
  },
  collectionPlan: {
    path: root + 'collection-plan.json',
    sha256: '0f3a9cbadcce29ce33210601938535a8a0dde8017c1393755c35705ea13181ec',
  },
  derivedFixture: {
    path: root + 'derived_ws_fixture.py',
    sha256: '885a33226c32760895cfc45307ff0ba98ffa9728c71c2d36392546fff6248fe8',
  },
  buildFragment: {
    path: root + 'fixture.mk',
    sha256: '8d114b0a50d0311a963ef86ca81e1fc75f0a6edc01a9ccac27c39335ea455e65',
  },
});
function requireDerived(value) {
  if (!value) throw new Error('derived-profile-provenance');
}
function verifyLabel(value) {
  requireDerived(value.suiteLabel === label);
  requireDerived(value.originalRetainedCount === 88);
  requireDerived(value.derivedMappedCount === 7);
  requireDerived(value.sourceManifestSha256 === ancestry);
}
export function telegramDerivedRefs(bundle, admission) {
  verifyLabel(bundle.entrypoint);
  verifyLabel(admission);
  const supplied = admission.derivedInputs;
  requireDerived(typeof supplied === 'object' && supplied !== null);
  requireDerived(Object.keys(supplied).length === Object.keys(descriptors).length);
  for (const [key, expected] of Object.entries(descriptors)) {
    const actual =
      key === 'buildFragment'
        ? bundle.controllerBoundary.temporaryMakeFragment
        : bundle.entrypoint[key];
    requireDerived(actual?.path === expected.path && actual?.sha256 === expected.sha256);
    requireDerived(supplied[key]?.path === expected.path.slice(5));
    requireDerived(supplied[key]?.sha256 === expected.sha256);
  }
  return Object.values(descriptors).map((item) => ({ ...item }));
}
