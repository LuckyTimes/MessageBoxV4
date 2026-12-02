import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  openDatabaseFixture,
  mintTestAdmission,
  type DatabaseFixture,
} from '../fixtures/database.js';
import { CurrentIdentityFacade } from '../../src/modules/identity/application/memberships.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';
import { DrizzleMembershipRepositoryFactory } from '../../src/modules/identity/infrastructure/persistence/drizzle-memberships.repository.js';
import { PrivateCredentialCandidateLookup } from '../../src/modules/identity/infrastructure/persistence/credential-lookup.js';
import {
  PinnedCredentialLookupStatements,
  PostgresLocalCredentialLookup,
} from '../../src/platform/database/control-operation.adapter.js';
import type { TransactionRequest } from '../../src/platform/database/transaction-runner.js';

describe('Private verified credential candidates on the real database', () => {
  const tenantId = '02502502-5025-4025-8025-025025025025';
  const userId = '02502502-5025-4025-8025-025025025026';
  const memberId = '02502502-5025-4025-8025-025025025027';
  const credentialId = '02502502-5025-4025-8025-025025025028';
  const password = 'synthetic-proof-password';
  let fixture: DatabaseFixture;
  let identity: CurrentIdentityFacade;
  function request(): TransactionRequest {
    return {
      admission: mintTestAdmission({ tenantId, actorId: userId }),
      operationId: 'synthetic-proof-revalidation',
      locks: [
        { rank: 10, namespace: 'tenant-authority', tenantId, resourceId: tenantId, mode: 'shared' },
      ],
    };
  }
  function verify(candidatePassword = password): Promise<object> {
    return identity.verifyLocalCredential({
      candidateTenantId: tenantId,
      email: 'proof@example.test',
      password: candidatePassword,
    });
  }
  beforeAll(async () => {
    fixture = await openDatabaseFixture('generated');
    const codec = new PasswordCodecAdapter();
    const registration = new PinnedCredentialLookupStatements();
    const lookup = new PrivateCredentialCandidateLookup(
      new PostgresLocalCredentialLookup(fixture.pool, registration),
      registration,
    );
    await lookup.onModuleInit();
    identity = new CurrentIdentityFacade(
      fixture.runner,
      new DrizzleMembershipRepositoryFactory(fixture.database, codec),
      codec,
      lookup,
    );
    const encoded = await codec.hash(password);
    await fixture.admin.query(
      'INSERT INTO identity.users(id,tenant_id,email,name,enabled) VALUES($1,$2,$3,$4,true)',
      [userId, tenantId, 'proof@example.test', 'Synthetic proof'],
    );
    await fixture.admin.query(
      "INSERT INTO identity.memberships(id,tenant_id,user_id,role,enabled,has_owner_grant,config_version,membership_revision,auth_revision) VALUES($1,$2,$3,'manager',true,false,1,1,1)",
      [memberId, tenantId, userId],
    );
    await fixture.admin.query(
      'INSERT INTO identity.password_credentials(id,tenant_id,user_id,encoded_hash,credential_revision) VALUES($1,$2,$3,$4,1)',
      [credentialId, tenantId, userId, encoded],
    );
  });
  afterAll(async () => {
    await fixture.admin.query('DELETE FROM identity.password_credentials WHERE tenant_id=$1', [
      tenantId,
    ]);
    await fixture.admin.query('DELETE FROM identity.memberships WHERE tenant_id=$1', [tenantId]);
    await fixture.admin.query('DELETE FROM identity.users WHERE tenant_id=$1', [tenantId]);
    await fixture.close();
  });

  it('keeps proofs opaque and rejects forged or cloned references', async () => {
    const proof = await verify();
    expect(Object.keys(proof)).toEqual([]);
    expect(identity.resolveCredential(proof)).toEqual({ tenantId, userId });
    expect(() => identity.resolveCredential({ ...proof })).toThrow();
    expect(() => identity.resolveCredential({ tenantId, userId })).toThrow();
    identity.consumeCredential(proof);
  });
  it('rejects wrong passwords and unknown tenant candidates', async () => {
    await expect(verify('incorrect-password')).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    await expect(
      identity.verifyLocalCredential({
        candidateTenantId: '02502502-5025-4025-8025-025025025029',
        email: 'proof@example.test',
        password,
      }),
    ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
  });
  it('revalidates repeatedly without consuming and consumes exactly once separately', async () => {
    const proof = await verify();
    await fixture.runner.run(request(), async (scope) => {
      await identity.revalidateCredential(scope, proof);
      await identity.revalidateCredential(scope, proof);
    });
    identity.consumeCredential(proof);
    expect(() => {
      identity.consumeCredential(proof);
    }).toThrow();
    expect(() => identity.resolveCredential(proof)).toThrow();
  });
  it('rejects a changed credential revision before admitting current facts', async () => {
    const proof = await verify();
    await fixture.admin.query(
      'UPDATE identity.password_credentials SET credential_revision=2 WHERE id=$1',
      [credentialId],
    );
    try {
      await expect(
        fixture.runner.run(request(), (scope) => identity.revalidateCredential(scope, proof)),
      ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    } finally {
      await fixture.admin.query(
        'UPDATE identity.password_credentials SET credential_revision=1 WHERE id=$1',
        [credentialId],
      );
      identity.consumeCredential(proof);
    }
  });

  it.each(['auth_revision', 'membership_revision'])(
    'rejects changed %s under the same tenant fence',
    async (column) => {
      const proof = await verify();
      await fixture.admin.query('UPDATE identity.memberships SET ' + column + '=2 WHERE id=$1', [
        memberId,
      ]);
      try {
        await expect(
          fixture.runner.run(request(), (scope) => identity.revalidateCredential(scope, proof)),
        ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
      } finally {
        await fixture.admin.query('UPDATE identity.memberships SET ' + column + '=1 WHERE id=$1', [
          memberId,
        ]);
        identity.consumeCredential(proof);
      }
    },
  );
  it('rejects disabled current membership both during verification and revalidation', async () => {
    const proof = await verify();
    await fixture.admin.query('UPDATE identity.memberships SET enabled=false WHERE id=$1', [
      memberId,
    ]);
    try {
      await expect(verify()).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
      await expect(
        fixture.runner.run(request(), (scope) => identity.revalidateCredential(scope, proof)),
      ).rejects.toMatchObject({ code: 'ACCESS_DENIED' });
    } finally {
      await fixture.admin.query('UPDATE identity.memberships SET enabled=true WHERE id=$1', [
        memberId,
      ]);
      identity.consumeCredential(proof);
    }
  });
  it('does not accept candidate proofs as ordinary transaction admission', async () => {
    const proof = await verify();
    await expect(
      fixture.runner.run({ ...request(), admission: proof }, () => Promise.resolve(undefined)),
    ).rejects.toThrow();
    identity.consumeCredential(proof);
  });
});
