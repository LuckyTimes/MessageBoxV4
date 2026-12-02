import { describe, expect, it } from 'vitest';
import {
  InvalidProvisioningIntent,
  ProvisioningIntent,
  ProvisioningIntentConflict,
} from './platform-provisioning.js';

const identity = {
  deploymentId: 'deployment-a',
  platformPrincipalId: 'platform-actor-a',
  intentKey: 'request-a',
  operationId: 'operation-a',
  tenantId: 'tenant-a',
  ownerId: 'owner-a',
};
const fingerprint = { keyId: 'key-a', digest: 'opaque-keyed-request-digest' };

describe('Provisioning intent', () => {
  it('reserves stable result identities without completing the operation', () => {
    const intent = ProvisioningIntent.reserve(identity, fingerprint);

    expect(intent.identity).toEqual(identity);
    expect(intent.matchRequest(fingerprint)).toBe('reserved');
  });

  it('rejects changed request fingerprints without revealing the original', () => {
    const intent = ProvisioningIntent.reserve(identity, fingerprint);

    expect(() => intent.matchRequest({ ...fingerprint, digest: 'changed' })).toThrow(
      ProvisioningIntentConflict,
    );
  });

  it('requires matching the recorded key version when checking a retry', () => {
    const intent = ProvisioningIntent.reserve(identity, fingerprint);

    expect(() => intent.matchRequest({ ...fingerprint, keyId: 'key-b' })).toThrow(
      ProvisioningIntentConflict,
    );
  });

  it('completes only the reserved tenant and owner identities', () => {
    const intent = ProvisioningIntent.reserve(identity, fingerprint);
    const completed = intent.complete({ tenantId: identity.tenantId, ownerId: identity.ownerId });

    expect(completed.state).toBe('completed');
    expect(completed.identity).toEqual(identity);
    expect(intent.state).toBe('reserved');
  });

  it('rejects completion for another tenant', () => {
    const intent = ProvisioningIntent.reserve(identity, fingerprint);

    expect(() => intent.complete({ tenantId: 'tenant-b', ownerId: identity.ownerId })).toThrow(
      ProvisioningIntentConflict,
    );
  });

  it('rejects completion for another owner', () => {
    const intent = ProvisioningIntent.reserve(identity, fingerprint);

    expect(() => intent.complete({ tenantId: identity.tenantId, ownerId: 'owner-b' })).toThrow(
      ProvisioningIntentConflict,
    );
  });

  it('replays completed identity without a new completion', () => {
    const intent = ProvisioningIntent.reserve(identity, fingerprint).complete({
      tenantId: identity.tenantId,
      ownerId: identity.ownerId,
    });

    expect(intent.matchRequest(fingerprint)).toBe('completed');
    expect(intent.complete({ tenantId: identity.tenantId, ownerId: identity.ownerId })).toBe(
      intent,
    );
  });

  it('copies caller data so mutation cannot redirect reserved identities', () => {
    const input = { ...identity };
    const digest = { ...fingerprint };
    const intent = ProvisioningIntent.reserve(input, digest);
    input.tenantId = 'tenant-b';
    digest.digest = 'changed';

    expect(intent.identity.tenantId).toBe(identity.tenantId);
    expect(intent.matchRequest(fingerprint)).toBe('reserved');
    expect(Object.isFrozen(intent.identity)).toBe(true);
  });

  it('rejects a missing intent key', () => {
    expect(() => ProvisioningIntent.reserve({ ...identity, intentKey: '' }, fingerprint)).toThrow(
      InvalidProvisioningIntent,
    );
  });

  it('rejects a missing fingerprint', () => {
    expect(() => ProvisioningIntent.reserve(identity, { ...fingerprint, digest: '' })).toThrow(
      InvalidProvisioningIntent,
    );
  });
});
