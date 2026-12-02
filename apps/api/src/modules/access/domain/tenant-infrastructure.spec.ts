import { expect, it } from 'vitest';
import {
  infrastructureIdentity,
  encodeInfrastructurePart,
  scopedInfrastructureIdentity,
  type InfrastructureFacts,
} from './tenant-infrastructure.js';

const facts: Exclude<InfrastructureFacts, { binding: 'subject' }> = Object.freeze({
  tenantId: 'tenant-a',
  actorUserId: 'actor-a',
  namespaceId: 'namespace-a',
  provider: 'telegram',
  accountId: 'same-account',
  accountGeneration: 1,
  configRevision: 1,
  resourceRevision: 1,
  projectionScope: 'current-history-v1',
  kind: 'cache',
  localId: 'same-local-id',
  use: 'read',
});
const scope = Object.freeze({
  actorUserId: 'actor-a',
  lifecycleRevision: 1,
  membershipRevision: 9007199254740993n,
  credentialRevision: 1n,
  authRevision: 1n,
  accessRevision: 1,
  configVersion: 1,
});
function key(change: Partial<Exclude<InfrastructureFacts, { binding: 'subject' }>> = {}): string {
  return infrastructureIdentity({ ...facts, ...change }).key;
}

it('keeps tenants and current protected cache revisions independent', () => {
  expect(key({ tenantId: 'tenant-b' })).not.toBe(key());
  const before = scopedInfrastructureIdentity(facts, scope);
  expect(scopedInfrastructureIdentity(facts, { ...scope, authRevision: 2n }).key).not.toBe(
    before.key,
  );
  expect(before.key).toContain('/9007199254740993/');
});
it('keeps equal local IDs from different providers independent', () => {
  expect(key({ provider: 'whatsapp' })).not.toBe(key());
});
it('keeps equal local IDs from different accounts independent', () => {
  expect(key({ accountId: 'account-b' })).not.toBe(key());
});
it('does not reuse a recreated account generation namespace', () => {
  expect(key({ accountGeneration: 2 })).not.toBe(key());
});
it('keeps resource kinds independent', () => {
  expect(key({ kind: 'storage' })).not.toBe(key());
});
it('keeps tuple boundaries distinct instead of concatenating raw IDs', () => {
  expect(key({ namespaceId: 'ab', accountId: 'c' })).not.toBe(
    key({ namespaceId: 'a', accountId: 'bc' }),
  );
});
it('encodes separators as opaque data', () => {
  expect(encodeInfrastructurePart('a/b')).toBe('612f62');
});
it('does not decode either percent encoding layer', () => {
  expect(key({ localId: '%2f' })).not.toBe(key({ localId: '%252f' }));
});
it('encodes dot segments without interpreting paths', () => {
  expect(encodeInfrastructurePart('../')).toBe('2e2e2f');
});
it('preserves NFC and NFD identifiers as different byte sequences', () => {
  expect(key({ localId: '\u00e9' })).not.toBe(key({ localId: 'e\u0301' }));
});
it('accepts a complete multibyte identifier at the exact byte bound', () => {
  expect(encodeInfrastructurePart('é'.repeat(128))).toHaveLength(512);
});
it('rejects an identifier exceeding the UTF8 byte bound', () => {
  expect(() => key({ localId: 'é'.repeat(129) })).toThrow();
});
it('rejects empty and NUL-containing identifiers', () => {
  expect(() => key({ localId: '' })).toThrow();
  expect(() => key({ localId: 'a\0b' })).toThrow();
});
it('rejects unpaired UTF16 surrogates instead of replacing them', () => {
  expect(() => key({ localId: '\ud800' })).toThrow();
});
it('preserves opaque numeric identifiers and their leading zeroes', () => {
  expect(key({ localId: '09007199254740993' })).not.toBe(key({ localId: '9007199254740993' }));
});
it('rejects invalid generations without rounding or clamping', () => {
  expect(() => key({ accountGeneration: Number.MAX_SAFE_INTEGER + 1 })).toThrow();
  expect(() => key({ accountGeneration: 1.5 })).toThrow();
});
