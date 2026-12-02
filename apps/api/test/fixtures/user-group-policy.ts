import { z } from 'zod';
import { randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { MessageBoxUserGroupPolicyResponse } from '@app/contracts';
import type { UserGroupPolicySnapshot } from '#modules/access';
import { openAccessFixture, type AccessFixture } from './access.js';
import {
  UserPolicyState,
  type PolicySeed,
  type PolicySeedOptions,
} from './user-group-policy-state.js';
import { UserPolicyHttp } from './user-group-policy-http.js';
import { admittedPolicyReceipt, isSuccessorPolicyBatch } from './user-policy-runtime-admission.mjs';

const policyManifestSchema = z.object({
  generatedBatch: z
    .string()
    .refine(
      (batch) =>
        isSuccessorPolicyBatch(batch) ||
        ['045_001', '028_001', '034_001', '062_001'].includes(batch),
    ),
  generatedReceiptSha256: z.string().regex(/^[a-f0-9]{64}$/),
});

const productionSources = [
  'apps/api/src/modules/access/application/user-group-policy.facade.ts',
  'apps/api/src/modules/access/application/current-user-group-policy.facade.ts',
  'apps/api/src/modules/access/access.module.ts',
  'apps/api/src/modules/access/index.ts',
  'apps/api/src/modules/administration/application/manage-user-group-policy.use-case.ts',
  'apps/api/src/modules/administration/application/user-policy-account-facts.ts',
  'apps/api/src/modules/administration/presentation/user-group-policy.controller.ts',
  'apps/api/src/modules/administration/administration.module.ts',
  'packages/contracts/src/messagebox/groups-policy.ts',
  'packages/contracts/src/messagebox/ids.ts',
  'packages/contracts/src/messagebox/memberships.ts',
  'packages/contracts/src/index.ts',
];
async function closurePins(): Promise<Readonly<Record<string, string>>> {
  const paths = productionSources.flatMap((path) => [
    path,
    path.replace('/src/', '/dist/').replace(/\.ts$/, '.js'),
  ]);
  const manifest = policyManifestSchema.parse(
    JSON.parse(
      await readFile(
        new URL('../../../../.cache/messagebox-v4/MB4-020/runtime-fixture.json', import.meta.url),
        'utf8',
      ),
    ),
  );
  const receipt =
    '.cache/messagebox-v4/MB4-020/generated-batch-' + manifest.generatedBatch + '.json';
  paths.push(
    'apps/api/test/fixtures/user-group-policy-http-child.mjs',
    'apps/api/test/fixtures/user-group-policy-http-hooks.mjs',
    'apps/api/test/fixtures/user-policy-runtime-admission.mjs',
    '.cache/messagebox-v4/MB4-020/runtime-fixture.json',
    receipt,
  );
  if (isSuccessorPolicyBatch(manifest.generatedBatch)) {
    const admission = await admittedPolicyReceipt();
    if (admission.manifest.generatedBatch !== manifest.generatedBatch)
      throw new Error('Policy closure batch changed during admission');
    paths.push('apps/api/test/fixtures/successor-policy-runtime.mjs', ...admission.evidencePaths);
  }
  if (manifest.generatedBatch === '062_001') {
    paths.push(
      '.cache/messagebox-v4/MB4-020/migration-verification-062_001.json',
      'scripts/database/security-inventory.json',
    );
  }
  const pins: Record<string, string> = {};
  for (const path of new Set(paths)) {
    const bytes = await readFile(new URL('../../../../' + path, import.meta.url));
    pins[path] = createHash('sha256').update(bytes).digest('hex');
  }
  if (pins[receipt] !== manifest.generatedReceiptSha256)
    throw new Error('Policy fixture receipt SHA-256 mismatch');
  return Object.freeze(pins);
}

export type PolicyScenario = PolicySeed & Readonly<{ csrf: string }>;
export function paired(s: MessageBoxUserGroupPolicyResponse): Readonly<{
  expectedIdentityConfigVersion: string;
  expectedAccessConfigVersion: number;
}> {
  return {
    expectedIdentityConfigVersion: s.identityConfigVersion,
    expectedAccessConfigVersion: s.accessConfigVersion,
  };
}
export class UserGroupPolicyFixture {
  constructor(
    readonly access: AccessFixture,
    readonly state: UserPolicyState,
    readonly http: UserPolicyHttp,
    private readonly beforePins: Readonly<Record<string, string>>,
  ) {}
  async seed(options: PolicySeedOptions = {}): Promise<PolicyScenario> {
    const actorRole = options.actorRole ?? 'tenant_admin';
    const actorOwner = options.actorOwner ?? actorRole === 'tenant_admin';
    const targetOwner = options.targetOwner ?? !actorOwner;
    const s = await this.access.seed({
      role: actorRole === 'supervisor' ? 'manager' : actorRole,
      actorOwner,
      targetOwner,
    });
    const seeded = await this.state.seed(s, { ...options, actorRole, targetOwner });
    return { ...seeded, ...(await this.http.login(s)) };
  }
  self(s: PolicyScenario): PolicyScenario {
    return { ...s, targetId: s.actorId };
  }
  group(s: PolicyScenario, index = 0): string {
    const id = s.groupIds[index];
    if (!id) throw new Error('Requested initial group not seeded');
    return id;
  }
  account(s: PolicyScenario, index = 0): string {
    const id = s.accountIds[index];
    if (!id) throw new Error('Requested initial account not seeded');
    return id;
  }
  async page(s: PolicyScenario): Promise<MessageBoxUserGroupPolicyResponse> {
    const response = await this.http.get(s);
    if (response.status !== 200)
      throw new Error('Actual policy GET failed: ' + String(response.status));
    return MessageBoxUserGroupPolicyResponse.parse(await response.json());
  }
  async groups(s: PolicyScenario, groupIds: readonly string[]): Promise<Response> {
    const current = await this.page(s);
    return this.http.put(s, 'groups', { ...paired(current), groupIds });
  }
  async policy(s: PolicyScenario, policy: UserGroupPolicySnapshot['policy']): Promise<Response> {
    const current = await this.page(s);
    return this.http.put(s, 'send-policy', { ...paired(current), policy });
  }
  async close(): Promise<void> {
    const failures: unknown[] = [];
    let cleanup: unknown = null;
    let bootstrapCleanup: unknown = null;
    try {
      await this.http.close();
    } catch (error: unknown) {
      failures.push(error);
    }
    try {
      if (this.http.exit !== null)
        bootstrapCleanup = await this.state.cleanupBootstraps([...this.http.bootstrapHashes]);
    } catch (error: unknown) {
      failures.push(error);
    }
    try {
      cleanup = await this.state.cleanup();
    } catch (error: unknown) {
      failures.push(error);
    }
    try {
      await this.access.close();
    } catch (error: unknown) {
      failures.push(error);
    }
    await this.recordClosure({ cleanup, bootstrapCleanup, closeFailures: failures.length });
    if (failures.length !== 0) throw new AggregateError(failures, 'Policy fixture close failed');
  }
  private async recordClosure(
    observation: Readonly<{
      cleanup: unknown;
      bootstrapCleanup: unknown;
      closeFailures: number;
    }>,
  ): Promise<void> {
    const afterPins = await closurePins();
    const drift = Object.keys(this.beforePins).filter(
      (path) => this.beforePins[path] !== afterPins[path],
    );
    const directory = new URL(
      '../../../../.cache/messagebox-v4/MB4-028/C-test-runtime/',
      import.meta.url,
    );
    await mkdir(directory, { recursive: true });
    await writeFile(
      new URL(randomUUID() + '.json', directory),
      JSON.stringify(
        {
          ownTenantIds: this.state.tenants,
          ...observation,
          knownBootstrapHashes: [...this.http.bootstrapHashes],
          events: this.http.events,
          exit: this.http.exit,
          beforePins: this.beforePins,
          afterPins,
          drift,
        },
        null,
        2,
      ) + '\n',
      { flag: 'wx' },
    );
    if (drift.length !== 0) throw new Error('Policy source or compiled closure drifted');
  }
}
export async function openUserGroupPolicyFixture(): Promise<UserGroupPolicyFixture> {
  const pins = await closurePins();
  const access = await openAccessFixture();
  const http = new UserPolicyHttp(access.database.runtimeUrl);
  const fixture = new UserGroupPolicyFixture(access, new UserPolicyState(access), http, pins);
  try {
    await http.start();
    return fixture;
  } catch (error: unknown) {
    try {
      await fixture.close();
    } catch (cleanupError: unknown) {
      const message = error instanceof Error ? error.message : 'Policy fixture startup failed';
      throw new AggregateError([error, cleanupError], message, { cause: cleanupError });
    }
    throw error;
  }
}
