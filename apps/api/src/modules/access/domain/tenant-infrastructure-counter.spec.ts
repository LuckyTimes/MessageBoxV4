import { expect, it } from 'vitest';
import {
  infrastructureIdentity,
  scopedInfrastructureIdentity,
  snapshotInfrastructureFacts,
  type InfrastructureFacts,
} from './tenant-infrastructure.js';

const facts: InfrastructureFacts = Object.freeze({
  tenantId: 'zero-tenant',
  actorUserId: 'zero-actor',
  namespaceId: 'zero-namespace',
  provider: 'telegram',
  accountId: 'zero-account',
  accountGeneration: 0,
  configRevision: 0,
  resourceRevision: 1,
  projectionScope: 'projection-v1',
  kind: 'cache',
  localId: 'same-local-resource',
  use: 'read',
});
const scope = Object.freeze({
  actorUserId: 'zero-actor',
  lifecycleRevision: 1,
  membershipRevision: 1n,
  credentialRevision: 1n,
  authRevision: 1n,
  accessRevision: 1,
  configVersion: 1,
});

it('ZC01 preserves canonical account zero counters without remapping', () => {
  expect(snapshotInfrastructureFacts(facts)).toMatchObject({
    accountGeneration: 0,
    configRevision: 0,
    resourceRevision: 1,
  });
  expect(infrastructureIdentity(facts).key).toContain('/0/cache/');
  expect(scopedInfrastructureIdentity(facts, scope).key).toMatch(
    /\/0\/1\/70726f6a656374696f6e2d7631$/,
  );
});
it('ZC02 isolates generation zero from generation one resource namespaces', () => {
  const one = { ...facts, accountGeneration: 1 };
  expect(infrastructureIdentity(facts).key).not.toBe(infrastructureIdentity(one).key);
  expect(infrastructureIdentity({ ...facts, kind: 'storage' }).key).not.toBe(
    infrastructureIdentity({ ...one, kind: 'storage' }).key,
  );
});
it('ZC03 config zero to one changes protected cache scope and preserves base identity', () => {
  const configured = { ...facts, configRevision: 1 };
  expect(infrastructureIdentity(configured).key).toBe(infrastructureIdentity(facts).key);
  expect(scopedInfrastructureIdentity(configured, scope).key).not.toBe(
    scopedInfrastructureIdentity(facts, scope).key,
  );
});
it('ZC04 preserves exact maximum safe account counters', () => {
  const maximum = {
    ...facts,
    accountGeneration: Number.MAX_SAFE_INTEGER,
    configRevision: Number.MAX_SAFE_INTEGER,
  };
  expect(snapshotInfrastructureFacts(maximum)).toMatchObject({
    accountGeneration: 9007199254740991,
    configRevision: 9007199254740991,
  });
  expect(infrastructureIdentity(maximum).key).toContain('/9007199254740991/cache/');
});
it('ZC05 rejects negative counters while the other account counter is zero', () => {
  expect(() => infrastructureIdentity({ ...facts, accountGeneration: -1 })).toThrow();
  expect(() => infrastructureIdentity({ ...facts, configRevision: -1 })).toThrow();
});
it('ZC06 rejects fractional account counters without rounding', () => {
  expect(() => infrastructureIdentity({ ...facts, accountGeneration: 0.5 })).toThrow();
  expect(() => infrastructureIdentity({ ...facts, configRevision: 0.5 })).toThrow();
});
it('ZC07 rejects unsafe account counters without clamping', () => {
  expect(() =>
    infrastructureIdentity({ ...facts, accountGeneration: Number.MAX_SAFE_INTEGER + 1 }),
  ).toThrow();
  expect(() =>
    infrastructureIdentity({ ...facts, configRevision: Number.MAX_SAFE_INTEGER + 1 }),
  ).toThrow();
});
it('ZC08 rejects nonfinite account counters without zero fallback', () => {
  expect(() => infrastructureIdentity({ ...facts, accountGeneration: Number.NaN })).toThrow();
  expect(() =>
    infrastructureIdentity({ ...facts, accountGeneration: Number.POSITIVE_INFINITY }),
  ).toThrow();
  expect(() =>
    infrastructureIdentity({ ...facts, accountGeneration: Number.NEGATIVE_INFINITY }),
  ).toThrow();
  expect(() => infrastructureIdentity({ ...facts, configRevision: Number.NaN })).toThrow();
  expect(() =>
    infrastructureIdentity({ ...facts, configRevision: Number.POSITIVE_INFINITY }),
  ).toThrow();
  expect(() =>
    infrastructureIdentity({ ...facts, configRevision: Number.NEGATIVE_INFINITY }),
  ).toThrow();
});
it('ZC09 retains strictly positive owning resource revisions', () => {
  expect(() => infrastructureIdentity({ ...facts, resourceRevision: 0 })).toThrow();
  expect(infrastructureIdentity(facts).resourceRevision).toBe(1);
});
it('ZC10 retains positive authority revisions independently of provider config zero', () => {
  expect(() => scopedInfrastructureIdentity(facts, { ...scope, lifecycleRevision: 0 })).toThrow();
  expect(() => scopedInfrastructureIdentity(facts, { ...scope, accessRevision: 0 })).toThrow();
  expect(() => scopedInfrastructureIdentity(facts, { ...scope, configVersion: 0 })).toThrow();
  expect(() => scopedInfrastructureIdentity(facts, { ...scope, membershipRevision: 0n })).toThrow();
  expect(() => scopedInfrastructureIdentity(facts, { ...scope, credentialRevision: 0n })).toThrow();
  expect(() => scopedInfrastructureIdentity(facts, { ...scope, authRevision: 0n })).toThrow();
});
