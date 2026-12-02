import { describe, expect, it } from 'vitest';
import {
  ProvisioningFingerprintKeyring,
  ProvisioningFingerprintUnavailable,
} from './provisioning-fingerprint.js';

const keyA = 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA';
const keyB = Buffer.alloc(32, 1).toString('base64url');
const config = { activeKeyId: 'a', keys: { a: keyA } };
const input = {
  deploymentId: 'deployment-a',
  platformPrincipalId: 'actor-a',
  intentKey: 'intent-a',
  workspaceName: 'Workspace',
  ownerEmail: 'Owner@example.test',
  ownerName: 'Owner',
  password: 'synthetic-password-only',
};

describe('Provisioning fingerprint keyring', () => {
  it('matches the fixed version-one length-prefixed HMAC vector', () => {
    const keyring = ProvisioningFingerprintKeyring.parse(config);

    expect(keyring.fingerprint(input)).toEqual({
      keyId: 'a',
      digest: 'PhP5qzeHdU7KbAikbfCxKL0ZPe1qYp6kppk20qvu0SY',
    });
  });

  it('returns the same keyed fingerprint for the same exact request', () => {
    const keyring = ProvisioningFingerprintKeyring.parse(config);

    expect(keyring.fingerprint(input)).toEqual(keyring.fingerprint({ ...input }));
    expect(keyring.fingerprint(input).digest).not.toContain(input.password);
  });

  it('binds password changes to the request fingerprint', () => {
    const keyring = ProvisioningFingerprintKeyring.parse(config);

    expect(keyring.fingerprint({ ...input, password: 'different-synthetic-password' })).not.toEqual(
      keyring.fingerprint(input),
    );
  });

  it('preserves exact email and whitespace rather than normalizing it', () => {
    const keyring = ProvisioningFingerprintKeyring.parse(config);

    expect(keyring.fingerprint({ ...input, ownerEmail: 'owner@example.test' })).not.toEqual(
      keyring.fingerprint(input),
    );
    expect(keyring.fingerprint({ ...input, ownerName: 'Owner ' })).not.toEqual(
      keyring.fingerprint(input),
    );
  });

  it('distinguishes concatenation-equivalent field sequences', () => {
    const keyring = ProvisioningFingerprintKeyring.parse(config);

    expect(keyring.fingerprint({ ...input, workspaceName: 'ab', ownerEmail: 'c' })).not.toEqual(
      keyring.fingerprint({ ...input, workspaceName: 'a', ownerEmail: 'bc' }),
    );
  });

  it('uses the recorded key after active-key rotation', () => {
    const original = ProvisioningFingerprintKeyring.parse(config);
    const rotated = ProvisioningFingerprintKeyring.parse({
      activeKeyId: 'b',
      keys: { a: keyA, b: keyB },
    });

    expect(rotated.fingerprint(input, 'a')).toEqual(original.fingerprint(input));
    expect(rotated.fingerprint(input)).not.toEqual(original.fingerprint(input));
  });

  it('fails closed if the recorded key has been removed', () => {
    const keyring = ProvisioningFingerprintKeyring.parse(config);

    expect(() => keyring.fingerprint(input, 'removed')).toThrow(ProvisioningFingerprintUnavailable);
  });

  it('rejects noncanonical key padding', () => {
    expect(() =>
      ProvisioningFingerprintKeyring.parse({
        activeKeyId: 'a',
        keys: { a: keyA + '=' },
      }),
    ).toThrow(ProvisioningFingerprintUnavailable);
  });

  it('rejects an empty keyring', () => {
    expect(() =>
      ProvisioningFingerprintKeyring.parse({
        activeKeyId: 'a',
        keys: {},
      }),
    ).toThrow(ProvisioningFingerprintUnavailable);
  });

  it('rejects an active key absent from the keyring', () => {
    expect(() =>
      ProvisioningFingerprintKeyring.parse({
        activeKeyId: 'missing',
        keys: { a: keyA },
      }),
    ).toThrow(ProvisioningFingerprintUnavailable);
  });

  it('rejects more than four keys', () => {
    expect(() =>
      ProvisioningFingerprintKeyring.parse({
        activeKeyId: 'a',
        keys: { a: keyA, b: keyA, c: keyA, d: keyA, e: keyA },
      }),
    ).toThrow(ProvisioningFingerprintUnavailable);
  });

  it('rejects malformed key identifiers', () => {
    expect(() =>
      ProvisioningFingerprintKeyring.parse({
        activeKeyId: 'a b',
        keys: { 'a b': keyA },
      }),
    ).toThrow(ProvisioningFingerprintUnavailable);
  });

  it('rejects malformed Unicode before UTF8 replacement can collapse inputs', () => {
    const keyring = ProvisioningFingerprintKeyring.parse(config);

    expect(() => keyring.fingerprint({ ...input, ownerName: '\uD800' })).toThrow(
      ProvisioningFingerprintUnavailable,
    );
  });

  it('does not allow oversized fields to allocate unbounded digest input', () => {
    const keyring = ProvisioningFingerprintKeyring.parse(config);

    expect(() => keyring.fingerprint({ ...input, ownerName: 'x'.repeat(65537) })).toThrow(
      ProvisioningFingerprintUnavailable,
    );
  });
});
