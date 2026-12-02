import { describe, expect, it } from 'vitest';
import { AppConfig } from './app-config.js';

const valid = { DATABASE_URL: 'postgresql://user:synthetic@db:5432/messagebox' };

describe('startup configuration', () => {
  it('rejects missing database configuration without echoing input', () => {
    expect(() => new AppConfig({ PORT: '3000' })).toThrow('DATABASE_URL');
  });

  it.each(['0', '65536', '1.5', 'abc', ''])('rejects invalid port %s', (port) => {
    expect(() => new AppConfig({ ...valid, PORT: port })).toThrow('PORT');
  });

  it('redacts invalid configuration values', () => {
    expect(
      () =>
        new AppConfig({
          DATABASE_URL: 'https://MARKER_SECRET@example.test/database',
          CORS_ORIGINS: 'https://MARKER_SECRET@example.test',
        }),
    ).toThrow('Invalid configuration keys: DATABASE_URL, CORS_ORIGINS');
  });

  it.each([
    '*',
    'null',
    'https://example.test/path',
    'https://example.test?secret=x',
    'https://example.test#fragment',
    'https://user:secret@example.test',
    'file:///tmp/data',
  ])('rejects a non-origin allowlist entry %s', (origin) => {
    expect(() => new AppConfig({ ...valid, CORS_ORIGINS: origin })).toThrow('CORS_ORIGINS');
  });

  it('keeps cross-origin access closed unless exact origins are configured', () => {
    const closed = new AppConfig(valid);
    const allowed = new AppConfig({
      ...valid,
      CORS_ORIGINS: 'https://example.test,http://localhost:3000',
    });
    expect(closed.corsOrigins).toEqual([]);
    expect(allowed.corsOrigins).toEqual(['https://example.test', 'http://localhost:3000']);
    expect(Object.isFrozen(allowed.corsOrigins)).toBe(true);
    expect(Object.isFrozen(allowed)).toBe(true);
  });
});

describe('local auth configuration boundary', () => {
  it('permits foundation startup without enabling authentication defaults', () => {
    const config = new AppConfig(valid);
    expect(config.localAuthPublicOrigin).toBeUndefined();
    expect(config.localAuthRateKey).toBeUndefined();
  });
  it.each([
    'https://example.test/',
    'https://example.test:443',
    'https://example.test/path',
    'https://example.test?x=1',
    'https://user@example.test',
    'null',
    '',
  ])('rejects noncanonical auth origin %s', (origin) => {
    expect(() => new AppConfig({ ...valid, LOCAL_AUTH_PUBLIC_ORIGIN: origin })).toThrow(
      'LOCAL_AUTH_PUBLIC_ORIGIN',
    );
  });
  it('requires HTTPS auth origin in production', () => {
    expect(
      () =>
        new AppConfig({
          ...valid,
          NODE_ENV: 'production',
          LOCAL_AUTH_PUBLIC_ORIGIN: 'http://example.test',
        }),
    ).toThrow('LOCAL_AUTH_PUBLIC_ORIGIN');
  });
  it('accepts canonical HTTPS and durable key without changing their bytes', () => {
    const key = Buffer.alloc(32, 5).toString('base64url');
    const config = new AppConfig({
      ...valid,
      NODE_ENV: 'production',
      LOCAL_AUTH_PUBLIC_ORIGIN: 'https://example.test',
      LOCAL_AUTH_RATE_KEY: key,
    });
    expect(config.localAuthRateKey).toBe(key);
    expect(config.localAuthPublicOrigin).toBe('https://example.test');
  });
  it.each(['MARKER_SECRET', 'A'.repeat(42) + 'B', 'A'.repeat(44)])(
    'does not echo invalid secret %s',
    (key) => {
      expect(() => new AppConfig({ ...valid, LOCAL_AUTH_RATE_KEY: key })).toThrow(
        'Invalid configuration keys: LOCAL_AUTH_RATE_KEY',
      );
    },
  );
});

describe('provisioning configuration boundary', () => {
  const key = Buffer.alloc(32, 7).toString('base64url');
  const configured = {
    ...valid,
    PROVISIONING_DEPLOYMENT_ID: ' deployment-v1 ',
    PROVISIONING_FINGERPRINT_ACTIVE_KEY_ID: 'key1',
    PROVISIONING_FINGERPRINT_KEYS: JSON.stringify({ key1: key }),
  };
  it('keeps the optional deployment keyring absent without synthesizing defaults', () => {
    const config = new AppConfig(valid);
    expect(config.provisioningDeploymentId).toBeUndefined();
    expect(config.provisioningFingerprintKeys).toBeUndefined();
    expect(config.provisioningFingerprintActiveKeyId).toBeUndefined();
  });
  it('retains exact deployment and canonical key bytes in an immutable map', () => {
    const config = new AppConfig(configured);
    expect(config.provisioningDeploymentId).toBe(' deployment-v1 ');
    expect(config.provisioningFingerprintKeys).toEqual({ key1: key });
    expect(Object.isFrozen(config.provisioningFingerprintKeys)).toBe(true);
  });
  it('allows incomplete valid configuration for health-only startup', () => {
    const config = new AppConfig({
      ...valid,
      PROVISIONING_FINGERPRINT_KEYS: configured.PROVISIONING_FINGERPRINT_KEYS,
    });
    expect(config.provisioningFingerprintActiveKeyId).toBeUndefined();
    expect(config.provisioningDeploymentId).toBeUndefined();
  });
  it('rejects duplicate JSON members before they can collapse', () => {
    expect(
      () =>
        new AppConfig({
          ...configured,
          PROVISIONING_FINGERPRINT_KEYS: '{"key1":"' + key + '","key1":"' + key + '"}',
        }),
    ).toThrow('Invalid configuration keys: PROVISIONING_FINGERPRINT_KEYS');
  });
  it('rejects escaped key spellings including duplicate aliases', () => {
    expect(
      () =>
        new AppConfig({
          ...configured,
          PROVISIONING_FINGERPRINT_KEYS: '{"key1":"' + key + '","\\u006bey1":"' + key + '"}',
        }),
    ).toThrow('Invalid configuration keys: PROVISIONING_FINGERPRINT_KEYS');
  });
  it('rejects noncanonical material and missing active key without echoing keys', () => {
    expect(
      () =>
        new AppConfig({
          ...configured,
          PROVISIONING_FINGERPRINT_KEYS: JSON.stringify({ key1: 'A'.repeat(42) + 'B' }),
        }),
    ).toThrow('Invalid configuration keys: PROVISIONING_FINGERPRINT_KEYS');
    expect(
      () => new AppConfig({ ...configured, PROVISIONING_FINGERPRINT_ACTIVE_KEY_ID: 'missing' }),
    ).toThrow('Invalid configuration keys: PROVISIONING_FINGERPRINT_ACTIVE_KEY_ID');
  });
  it('bounds the keyring to one through four keys', () => {
    expect(() => new AppConfig({ ...configured, PROVISIONING_FINGERPRINT_KEYS: '{}' })).toThrow(
      'PROVISIONING_FINGERPRINT_KEYS',
    );
    expect(
      () =>
        new AppConfig({
          ...configured,
          PROVISIONING_FINGERPRINT_KEYS: JSON.stringify({
            key1: key,
            key2: key,
            key3: key,
            key4: key,
            key5: key,
          }),
        }),
    ).toThrow('PROVISIONING_FINGERPRINT_KEYS');
    expect(
      new AppConfig({
        ...configured,
        PROVISIONING_FINGERPRINT_KEYS: JSON.stringify({
          key1: key,
          key2: key,
          key3: key,
          key4: key,
        }),
      }).provisioningFingerprintKeys,
    ).toEqual({ key1: key, key2: key, key3: key, key4: key });
  });
  it('rejects malformed deployment identifiers without disclosing their value', () => {
    expect(() => new AppConfig({ ...configured, PROVISIONING_DEPLOYMENT_ID: 'secret\n' })).toThrow(
      'Invalid configuration keys: PROVISIONING_DEPLOYMENT_ID',
    );
    expect(() => new AppConfig({ ...configured, PROVISIONING_DEPLOYMENT_ID: '\uD800' })).toThrow(
      'Invalid configuration keys: PROVISIONING_DEPLOYMENT_ID',
    );
    expect(() => new AppConfig({ ...configured, PROVISIONING_DEPLOYMENT_ID: '' })).toThrow(
      'Invalid configuration keys: PROVISIONING_DEPLOYMENT_ID',
    );
  });
});

describe('list cursor configuration boundary', () => {
  it('keeps health startup available without enabling cursor keys', () => {
    expect(new AppConfig(valid).listCursorKey).toBeUndefined();
  });
  it('retains a dedicated canonical 32-byte key', () => {
    const key = Buffer.alloc(32, 9).toString('base64url');
    expect(new AppConfig({ ...valid, LIST_CURSOR_KEY: key }).listCursorKey).toBe(key);
  });
  it.each(['MARKER_SECRET', '', 'A'.repeat(42) + 'B', 'A'.repeat(44)])(
    'rejects malformed cursor material without disclosure: %s',
    (key) => {
      expect(() => new AppConfig({ ...valid, LIST_CURSOR_KEY: key })).toThrow(
        'Invalid configuration keys: LIST_CURSOR_KEY',
      );
    },
  );
});

describe('realtime control configuration boundary', () => {
  it('requires an explicit profile and preserves its immutable limits', () => {
    const limits = { perSession: 2, total: 4, ttlMs: 120_000 };
    const enabled = new AppConfig({
      ...valid,
      MESSAGEBOX_REALTIME_CONTROL_LIMITS: JSON.stringify(limits),
    });
    expect(new AppConfig(valid).realtimeControlLimits).toBeUndefined();
    expect(enabled.realtimeControlLimits).toEqual(limits);
    expect(Object.isFrozen(enabled.realtimeControlLimits)).toBe(true);
  });

  it.each([
    ['empty', ''],
    ['malformed', 'MARKER_SECRET'],
    ['empty object', '{}'],
    ['missing TTL', '{"perSession":2,"total":4}'],
    ['inverted capacity', '{"perSession":2,"total":1,"ttlMs":120000}'],
    ['zero TTL', '{"perSession":2,"total":4,"ttlMs":0}'],
    ['string capacity', '{"perSession":"2","total":4,"ttlMs":120000}'],
    ['unsafe integer', '{"perSession":2,"total":9007199254740992,"ttlMs":120000}'],
    ['additional field', '{"perSession":2,"total":4,"ttlMs":120000,"extra":"MARKER_SECRET"}'],
  ])('rejects %s limits without echoing values', (_scenario, value) => {
    expect(() => new AppConfig({ ...valid, MESSAGEBOX_REALTIME_CONTROL_LIMITS: value })).toThrow(
      /^Invalid configuration keys: MESSAGEBOX_REALTIME_CONTROL_LIMITS$/u,
    );
  });
});
