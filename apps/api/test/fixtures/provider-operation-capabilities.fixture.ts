import { createHash, randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import type { TransactionScope } from '../../src/platform/database/transaction-scope.js';
import type { TransactionRequest } from '../../src/platform/database/transaction-runner.js';
import {
  ProviderOperationRegistration,
  type ProviderOperationSnapshot,
  type ProviderOperationProducer,
  type CurrentProviderOperation,
  type ProviderOperationCapabilities,
} from '../../src/modules/connections/application/provider-operation-capabilities.js';
import {
  CurrentProviderOperationCapabilities,
  ProviderOperationReader,
} from '../../src/modules/connections/infrastructure/provider-operation-capabilities.js';
import { ProviderContractAdapter } from '../../src/modules/connections/infrastructure/provider-contract-adapter.js';
import { providerCapabilityContexts } from '../../src/modules/connections/infrastructure/provider-capabilities-projection.js';
import { ProviderAccountUnavailableError } from '../../src/modules/connections/domain/provider-accounts.js';
import type { ProviderAccount } from '../../src/modules/connections/domain/provider-accounts.js';
import {
  openProviderAccountResourceFixture,
  type ProviderAccountResourceFixture,
} from './provider-account-resource.js';
import { rawCapabilities, SyntheticCapabilityTransport } from './provider-capabilities.fixture.js';
import type { AccessScenario } from './access.js';

export interface OperationScenario {
  readonly actor: AccessScenario;
  readonly owner: AccessScenario;
  readonly account: ProviderAccount;
}
interface OwnedOperation {
  readonly scenario: OperationScenario;
  readonly snapshot: ProviderOperationSnapshot;
  readonly allowed: boolean;
}
/** Synthetic owning operation producer ONLY; real Access/Identity/accounts/transaction fences. */
export class ProviderOperationFixture implements ProviderOperationProducer {
  readonly registration = new ProviderOperationRegistration();
  readonly transport = new SyntheticCapabilityTransport();
  readonly facade: CurrentProviderOperationCapabilities;
  private readonly operations = new WeakMap<object, OwnedOperation>();
  private readonly admissions = new WeakMap<object, object>();
  constructor(readonly resources: ProviderAccountResourceFixture) {
    const accounts = resources.accounts;
    this.registration.register(this);
    this.facade = new CurrentProviderOperationCapabilities(
      new ProviderOperationReader(
        this.registration,
        accounts.facade,
        accounts.access.services.read,
        accounts.access.services.runner,
      ),
      accounts.access.services.runner,
      new ProviderContractAdapter(this.transport, providerCapabilityContexts),
    );
    this.transport.payload = rawCapabilities({
      outgoing: { document: true, voice: true },
      max_document_bytes: 1024,
    });
  }
  async seed(): Promise<OperationScenario> {
    const actor = await this.resources.seed('manager');
    const owner = await this.resources.controller(actor);
    const account = await this.resources.accounts.create(owner);
    await this.resources.accounts.bindSyntheticNative(owner, account.id);
    const current = await this.resources.accounts.read(owner, account.id);
    if (!current) throw new Error('Fixture account missing');
    return { actor, owner, account: current };
  }
  issue(scenario: OperationScenario, patch: Partial<ProviderOperationSnapshot> = {}): object {
    const token = Object.freeze({});
    const snapshot: ProviderOperationSnapshot = Object.freeze({
      tenantId: scenario.actor.tenantId,
      actorId: scenario.actor.actorId,
      subjectId: randomUUID(),
      conversationId: randomUUID(),
      accountId: scenario.account.id,
      provider: scenario.account.provider,
      accountGeneration: scenario.account.accountGeneration,
      subjectVersion: 1,
      assignmentVersion: 1,
      dialogGeneration: 1,
      sessionId: randomUUID(),
      chatKind: 'direct',
      direction: 'outgoing',
      operation: 'message.document',
      ...patch,
    });
    this.operations.set(token, { scenario, snapshot, allowed: true });
    return token;
  }
  change(token: object, patch: Partial<ProviderOperationSnapshot>): void {
    const old = this.entry(token);
    this.operations.set(token, { ...old, snapshot: Object.freeze({ ...old.snapshot, ...patch }) });
  }
  deny(token: object): void {
    this.operations.set(token, { ...this.entry(token), allowed: false });
  }
  snapshot(token: object): ProviderOperationSnapshot {
    return this.entry(token).snapshot;
  }
  private entry(token: unknown): OwnedOperation {
    if (typeof token !== 'object' || token === null) throw new ProviderAccountUnavailableError();
    const entry = this.operations.get(token);
    if (!entry) throw new ProviderAccountUnavailableError();
    return entry;
  }
  async load(scope: TransactionScope, token: unknown): Promise<CurrentProviderOperation> {
    const entry = this.entry(token);
    if (!entry.allowed) throw new ProviderAccountUnavailableError();
    const services = this.resources.accounts.access.services;
    if (typeof token !== 'object' || token === null) throw new ProviderAccountUnavailableError();
    const proof = this.admissions.get(token);
    if (!proof) throw new ProviderAccountUnavailableError();
    const context = await services.facade.resolveCurrentContext(scope, {
      kind: 'local_cookie',
      proof,
    });
    return Object.freeze({
      context,
      snapshot: entry.snapshot,
      authorityRevision: createHash('sha256')
        .update(
          JSON.stringify([
            'synthetic-local-owner',
            entry.scenario.actor.sessionId,
            entry.snapshot.sessionId,
          ]),
        )
        .digest('hex'),
    });
  }
  async request(token: object): Promise<TransactionRequest> {
    const { snapshot, scenario } = this.entry(token);
    const admission = await this.resources.accounts.access.services.authentication.verifyCookie(
      scenario.actor.cookie,
    );
    this.admissions.set(token, admission);
    return {
      admission,
      operationId: randomUUID(),
      locks: [
        {
          rank: 10,
          namespace: 'tenant-authority',
          tenantId: scenario.actor.tenantId,
          resourceId: scenario.actor.tenantId,
          mode: 'shared',
        },
        {
          rank: 20,
          namespace: 'connections-account',
          tenantId: scenario.actor.tenantId,
          resourceId: scenario.account.id,
          mode: 'shared',
        },
        {
          rank: 30,
          namespace: 'messaging-subject',
          tenantId: scenario.actor.tenantId,
          resourceId: snapshot.subjectId,
          mode: 'shared',
        },
      ],
    };
  }
  async prepare(token: object): Promise<object> {
    return this.facade.prepare(await this.request(token), token);
  }
  async observe(token: object): Promise<object> {
    return this.facade.observe(await this.prepare(token), new AbortController().signal);
  }
  async consume(token: object, observation: unknown): Promise<ProviderOperationCapabilities> {
    return this.run(token, (scope) => this.facade.consume(scope, token, observation));
  }
  async run<T>(token: object, work: (scope: TransactionScope) => Promise<T>): Promise<T> {
    return this.resources.accounts.access.services.runner.run(await this.request(token), work);
  }
  async close(): Promise<void> {
    const tenants = this.resources.knownTenants();
    await this.resources.close();
    const directory = new URL(
      '../../../../.cache/messagebox-v4/MB4-044/provider-input-correction/',
      import.meta.url,
    );
    await mkdir(directory, { recursive: true });
    await writeFile(
      new URL('cleanup-' + randomUUID() + '.json', directory),
      JSON.stringify(
        {
          syntheticOwner: true,
          nativeCalls: 0,
          tenantIds: tenants,
          tables: this.resources.cleanupRows,
          providerReads: this.transport.reads.length,
        },
        null,
        2,
      ) + '\n',
      { flag: 'wx', mode: 0o600 },
    );
  }
}
export async function openProviderOperationFixture(): Promise<ProviderOperationFixture> {
  return new ProviderOperationFixture(await openProviderAccountResourceFixture());
}
