import { afterAll, beforeAll, expect, it } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import type { InfrastructureFacts, InfrastructureIssuer } from '#modules/access';
import { infrastructureIdentity } from '../../src/modules/access/domain/tenant-infrastructure.js';
import { compositionPins } from '../fixtures/tenant-infrastructure-owners-observations.js';
import {
  openSubjectInfrastructureFixture,
  SubjectStorageOwner,
  type SubjectInfrastructureFixture,
  type SubjectScenario,
} from '../fixtures/tenant-infrastructure-subject.js';

let f: SubjectInfrastructureFixture;
let a: SubjectScenario, b: SubjectScenario;
let write: SubjectStorageOwner, read: SubjectStorageOwner, other: SubjectStorageOwner;
let before: Readonly<Record<string, string>>;
const root = new URL('../../../../', import.meta.url);
async function pins(): Promise<Readonly<Record<string, string>>> {
  const path = 'apps/api/test/integration/tenant-infrastructure-subject.spec.ts';
  return {
    ...(await compositionPins()),
    [path]: createHash('sha256')
      .update(await readFile(new URL(path, root)))
      .digest('hex'),
  };
}
beforeAll(async () => {
  before = await pins();
  f = await openSubjectInfrastructureFixture();
  write = new SubjectStorageOwner(f, 'write');
  read = new SubjectStorageOwner(f, 'read');
  other = new SubjectStorageOwner(f, 'write');
  f.infrastructure.registerProducer(write);
  f.infrastructure.registerProducer(read);
  f.infrastructure.registerProducer(other);
});
beforeAll(async () => {
  a = await f.seed();
});
beforeAll(async () => {
  b = await f.seed();
});
afterAll(async () => {
  await f.close();
  const after = await pins();
  const drift = Object.keys(before).filter((path) => before[path] !== after[path]);
  const dir = new URL(
    '.cache/messagebox-v4/MB4-030/correction-subject-storage-second-20261114/',
    root,
  );
  await mkdir(dir, { recursive: true });
  await writeFile(
    new URL('closure-002.json', dir),
    JSON.stringify(
      {
        before,
        after,
        drift,
        cleanupRows: f.cleanupRows,
        ownProcesses: 0,
        nativeCalls: 0,
      },
      null,
      2,
    ) + '\n',
    { flag: 'wx', mode: 0o600 },
  );
  expect(drift).toEqual([]);
  expect(f.cleanupRows.every((row) => row.rows === 0)).toBe(true);
});
async function identity(scenario: SubjectScenario) {
  return f.run(scenario, async (scope, grant) => {
    const proof = await write.grant(scope, grant);
    const handle = await f.infrastructure.resolve(scope, grant.context, proof, write.request());
    expect(scope.locks.map((lock) => lock.rank)).toEqual([10, 30]);
    return f.infrastructure.revalidate(scope, handle);
  });
}
async function ownerIsolation(): Promise<void> {
  await f.run(a, async (scope, grant) => {
    const oldProof = await write.grant(scope, grant);
    const handle = await f.infrastructure.resolve(scope, grant.context, oldProof, write.request());
    const secondProof = await other.grant(scope, grant);
    const second = await f.infrastructure.resolve(
      scope,
      grant.context,
      secondProof,
      other.request(),
    );
    await write.issue(scope);
    await expect(f.infrastructure.revalidate(scope, handle)).rejects.toThrow();
    expect((await f.infrastructure.revalidate(scope, second)).use).toBe('write');
    other.available = false;
    await expect(f.infrastructure.revalidate(scope, second)).rejects.toThrow(
      'SUBJECT_OWNER_DENIED',
    );
    other.available = true;
    const readProof = await read.grant(scope, grant);
    await expect(
      f.infrastructure.resolve(scope, grant.context, readProof, write.request()),
    ).rejects.toThrow();
    await expect(
      f.infrastructure.resolve(scope, grant.context, { ...readProof }, read.request()),
    ).rejects.toThrow();
  });
}
async function scopeIsolation(): Promise<void> {
  const captured = await f.run(a, async (scope, grant) => {
    const proof = await write.grant(scope, grant);
    const handle = await f.infrastructure.resolve(scope, grant.context, proof, write.request());
    await expect(
      f.infrastructure.resolve(scope, grant.context, proof, {
        ...write.request(),
        localId: 'another-object',
      }),
    ).rejects.toThrow();
    return { scope, proof, handle };
  });
  await expect(f.infrastructure.revalidate(captured.scope, captured.handle)).rejects.toThrow();
  await f.run(b, async (scope, grant) => {
    await expect(
      f.infrastructure.resolve(scope, grant.context, captured.proof, write.request()),
    ).rejects.toThrow();
    await expect(write.grant(scope, { ...grant, scenario: a })).rejects.toThrow();
  });
}
async function fenceIsolation(facts: InfrastructureFacts): Promise<void> {
  if (facts.binding !== 'subject') throw new Error('Expected subject facts');
  let issuer: InfrastructureIssuer | undefined;
  f.infrastructure.registerProducer({
    bindIssuer(value): void {
      issuer = value;
    },
    requireCurrent(): Promise<never> {
      throw new Error('Negative-only owner');
    },
  });
  await f.access.run(a.auth, 'shared', (scope) => {
    const bound = issuer;
    if (!bound) throw new Error('Missing negative issuer');
    expect(() => bound.issue(scope, 'missing-subject-fence', facts)).toThrow();
    return Promise.resolve();
  });
  await f.run(a, (scope) => {
    const bound = issuer;
    if (!bound) throw new Error('Missing negative issuer');
    const provider: InfrastructureFacts = {
      kind: 'storage',
      use: 'write',
      localId: facts.localId,
      tenantId: facts.tenantId,
      actorUserId: facts.actorUserId,
      namespaceId: facts.namespaceId,
      provider: 'telegram',
      accountId: a.subjectId,
      accountGeneration: 0,
      configRevision: 0,
      resourceRevision: 1,
      projectionScope: 'provider',
    };
    expect(() => bound.issue(scope, 'missing-account-fence', provider)).toThrow();
    expect(infrastructureIdentity(provider).key.startsWith('mb4-infra-v1/')).toBe(true);
    expect(infrastructureIdentity(provider).key).not.toBe(infrastructureIdentity(facts).key);
    const mixed = { ...facts };
    Object.defineProperty(mixed, 'provider', { value: 'telegram' });
    expect(() => infrastructureIdentity(mixed)).toThrow();
    const foreign = { ...facts, subjectId: b.subjectId };
    expect(() => bound.issue(scope, 'foreign-subject-fence', foreign)).toThrow();
    return Promise.resolve();
  });
}
async function currentOwner(): Promise<void> {
  await f.run(a, async (scope, grant) => {
    const proof = await write.grant(scope, grant);
    const handle = await f.infrastructure.resolve(scope, grant.context, proof, write.request());
    await f.access.database.admin.query(
      'UPDATE messaging.responsibilities SET owner_user_id=$1 WHERE tenant_id=$2',
      [a.auth.targetId, a.auth.tenantId],
    );
    await expect(f.infrastructure.revalidate(scope, handle)).rejects.toThrow();
  });
  await expect(identity(a)).rejects.toThrow();
  await f.access.database.admin.query(
    'UPDATE messaging.responsibilities SET owner_user_id=$1 WHERE tenant_id=$2',
    [a.auth.actorId, a.auth.tenantId],
  );
  await f.run(a, async (scope, grant) => {
    const proof = await write.grant(scope, grant);
    const handle = await f.infrastructure.resolve(scope, grant.context, proof, write.request());
    await f.access.database.admin.query(
      'UPDATE messaging.subjects SET dialog_generation=dialog_generation+1 WHERE tenant_id=$1',
      [a.auth.tenantId],
    );
    await expect(f.infrastructure.revalidate(scope, handle)).rejects.toThrow();
  });
}
async function currentTenantAndAuth(): Promise<void> {
  await expect(
    f.run(b, async (scope, grant) => {
      const proof = await write.grant(scope, grant);
      const handle = await f.infrastructure.resolve(scope, grant.context, proof, write.request());
      await f.access.database.admin.query(
        'UPDATE identity.local_auth_sessions SET revoked_at=now() WHERE tenant_id=$1',
        [b.auth.tenantId],
      );
      await expect(f.infrastructure.revalidate(scope, handle)).rejects.toThrow();
    }),
  ).rejects.toThrow();
  await expect(identity(b)).rejects.toThrow();
  await f.access.database.admin.query(
    "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=lifecycle_revision+1 WHERE id=$1",
    [a.auth.tenantId],
  );
  await expect(identity(a)).rejects.toThrow();
}
it('authorizes subject storage without accounts while retaining owner, scope and current authority fences', async () => {
  expect(await f.accountCount()).toBe(0);
  const first = await identity(a);
  const second = await identity(b);
  expect(first.key).not.toBe(second.key);
  expect(first.key.startsWith('mb4-infra-subject-v1/')).toBe(true);
  expect(first.key).not.toContain('..');
  expect(first.key).not.toContain('%2F');
  expect(first.provider).toBeUndefined();
  expect(first.accountId).toBeUndefined();
  await ownerIsolation();
  await scopeIsolation();
  await fenceIsolation(first);
  await currentOwner();
  await currentTenantAndAuth();
  expect(await f.accountCount()).toBe(0);
});
