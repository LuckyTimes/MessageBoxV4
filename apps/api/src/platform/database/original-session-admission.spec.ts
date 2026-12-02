import { expect, it, vi } from 'vitest';
import { TenantAdmissionRegistry } from './tenant-admission.js';

const binding = Object.freeze({
  tenantId: '02000000-0000-4000-8000-000000000001',
  actorId: 'actor',
});
const scope = Object.freeze({ tenantId: binding.tenantId, operationId: '020', locks: [] });
function verifier(proof: object) {
  return {
    owns: (candidate: unknown) => candidate === proof,
    resolve: vi.fn(() => binding),
    revalidate: vi.fn(() => Promise.resolve()),
  };
}
function setup() {
  const registry = new TenantAdmissionRegistry();
  const cookieProof = {},
    integrationProof = {},
    receiptProof = {},
    originalProof = {};
  const cookie = verifier(cookieProof),
    integration = verifier(integrationProof);
  const receipt = verifier(receiptProof),
    original = verifier(originalProof);
  registry.registerIdentityVerifier(cookie);
  registry.registerIntegrationVerifier(integration);
  registry.registerProviderReceiptVerifier(receipt);
  registry.registerOriginalSessionVerifier(original);
  return {
    registry,
    cookie,
    integration,
    receipt,
    original,
    cookieProof,
    integrationProof,
    receiptProof,
    originalProof,
  };
}
it.each(['cookie', 'integration', 'receipt', 'original'] as const)(
  'preserves distinct %s routing for resolution and revalidation',
  async (purpose) => {
    const f = setup();
    const proof = {
      cookie: f.cookieProof,
      integration: f.integrationProof,
      receipt: f.receiptProof,
      original: f.originalProof,
    }[purpose];
    expect(f.registry.resolve(proof)).toEqual(binding);
    await f.registry.revalidate(scope, proof);
    expect(f[purpose].resolve).toHaveBeenCalledExactlyOnceWith(proof);
    expect(f[purpose].revalidate).toHaveBeenCalledExactlyOnceWith(scope, proof);
    const unused = [f.cookie, f.integration, f.receipt, f.original].filter(
      (candidate) => candidate !== f[purpose],
    );
    for (const candidate of unused) {
      expect(candidate.resolve).not.toHaveBeenCalled();
      expect(candidate.revalidate).not.toHaveBeenCalled();
    }
  },
);
it('does not authenticate when owns and provisional resolve succeed', async () => {
  const f = setup();
  const rejection = new Error('original session revoked');
  f.original.revalidate.mockRejectedValueOnce(rejection);
  expect(f.registry.resolve(f.originalProof)).toEqual(binding);
  await expect(f.registry.revalidate(scope, f.originalProof)).rejects.toBe(rejection);
  expect(f.cookie.revalidate).not.toHaveBeenCalled();
});
it('cannot replace the registered original-session owner', () => {
  const f = setup();
  expect(() => {
    f.registry.registerOriginalSessionVerifier(f.original);
  }).not.toThrow();
  expect(() => {
    f.registry.registerOriginalSessionVerifier(verifier({}));
  }).toThrow();
});
