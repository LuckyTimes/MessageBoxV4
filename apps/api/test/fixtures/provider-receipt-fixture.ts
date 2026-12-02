import { randomBytes, randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { MessageBoxApiError, MessageBoxPrivateProviderReadResponse } from '@app/contracts';
import { openAccessFixture, type AccessFixture } from './access.js';
import { openDatabaseFixture } from './database.js';
import { HistoryState, historyAttempt } from './history-state.js';
import { MessageReadsAuth } from './message-reads-native-client.js';
import { ProviderReceiptNativeClient } from './provider-receipt-native-client.js';
import { ProviderReceiptSeed } from './provider-receipt-seed.js';
import { ProviderReceiptEffects } from './provider-receipt-effects.js';
import { providerPins, providerEvidence, providerClosure } from './provider-receipt-closure.js';
import {
  receiptBody,
  receiptPath,
  signReceipt,
  type SignedReceipt,
} from './provider-receipt-wire.js';
import type { ProviderReceiptKey } from '../../src/platform/config/env.schema.js';
import type { PolicyScenario } from './user-group-policy.js';
export class ProviderReceiptFixture {
  readonly seed: ProviderReceiptSeed;
  readonly effects: ProviderReceiptEffects;
  readonly observations: unknown[] = [];
  private readonly loginBuckets: string[] = [];
  private globals: Readonly<Record<string, string>> = {};
  private native: ProviderReceiptNativeClient | undefined;
  private login: MessageReadsAuth | undefined;
  owner: PolicyScenario | undefined;
  admin: PolicyScenario | undefined;
  constructor(
    readonly access: AccessFixture,
    private readonly pins: Readonly<Record<string, string>>,
  ) {
    this.seed = new ProviderReceiptSeed(access);
    this.effects = new ProviderReceiptEffects(access.database.admin, this.seed.tenants);
  }
  get client(): ProviderReceiptNativeClient {
    if (!this.native) throw Error('Native absent');
    return this.native;
  }
  get key(): ProviderReceiptKey {
    const key = this.seed.keys[0];
    if (!key) throw Error('Key absent');
    return key;
  }
  get badBindingKey(): ProviderReceiptKey {
    const key = this.seed.keys[2];
    if (!key) throw Error('Key absent');
    return key;
  }
  get missingKey(): ProviderReceiptKey {
    const key = this.seed.keys[3];
    if (!key) throw Error('Key absent');
    return key;
  }
  get missingTenantKey(): ProviderReceiptKey {
    const key = this.seed.keys[4];
    if (!key) throw Error('Key absent');
    return key;
  }
  async prepare(): Promise<void> {
    this.globals = await this.effects.globalPlatform();
    await this.seed.prepare();
    const second = this.seed.keys[1];
    if (!second) throw Error('Second own account absent');
    this.seed.keys.push({
      ...this.key,
      keyId: randomUUID(),
      secret: randomBytes(32).toString('base64url'),
      accountId: second.accountId,
    });
    this.seed.keys.push({
      ...this.key,
      keyId: randomUUID(),
      secret: randomBytes(32).toString('base64url'),
      accountId: randomUUID(),
    });
    const missingTenantId = randomUUID();
    this.seed.tenants.push(missingTenantId);
    this.seed.keys.push({
      ...this.key,
      keyId: randomUUID(),
      secret: randomBytes(32).toString('base64url'),
      tenantId: missingTenantId,
    });
    this.native = new ProviderReceiptNativeClient(this.seed.keys);
    this.login = new MessageReadsAuth(this.client);
    await providerEvidence({ phase: 'seeded-before-child', tenants: this.seed.tenants });
  }
  async prepareN2(): Promise<void> {
    await this.prepare();
    await this.seed.prepareForeign();
  }
  get principal(): PolicyScenario {
    if (!this.owner) throw Error('Owner absent');
    return this.owner;
  }
  get administrator(): PolicyScenario {
    if (!this.admin) throw Error('Admin absent');
    return this.admin;
  }
  get foreignKey(): ProviderReceiptKey {
    const key = this.seed.keys[5];
    if (!key || key.tenantId !== this.seed.foreign?.tenantId)
      throw Error('Explicit N2 foreign key absent');
    return key;
  }
  async start(): Promise<void> {
    await this.client.start(this.access.database.runtimeUrl);
  }
  async loginOwner(): Promise<void> {
    if (!this.login || !this.seed.owner) throw Error('Principal absent');
    this.loginBuckets.push(this.client.loginBucket(this.seed.owner.actorId));
    this.owner = await this.login.login(this.seed.owner);
  }
  async loginAdmin(): Promise<void> {
    if (!this.login || !this.seed.owner) throw Error('Principal absent');
    this.loginBuckets.push(this.client.loginBucket(this.seed.owner.targetId));
    this.admin = await this.login.login({ ...this.seed.owner, actorId: this.seed.owner.targetId });
  }
  post(signed: SignedReceipt, path = receiptPath): Promise<Response> {
    return fetch(this.client.base + path, {
      method: 'POST',
      headers: signed.headers,
      body: new Uint8Array(signed.body),
      signal: AbortSignal.timeout(3500),
    });
  }
  async ok(
    signed: SignedReceipt,
  ): Promise<ReturnType<typeof MessageBoxPrivateProviderReadResponse.parse>> {
    const response = await this.post(signed);
    expect(response.status).toBe(200);
    expect(response.headers.get('cache-control')).toBe('no-store');
    const body = MessageBoxPrivateProviderReadResponse.parse(await response.json());
    this.observations.push({ status: 200, ...body });
    return body;
  }
  async deny(signed: SignedReceipt, status = 401, code = 'AUTHENTICATION_REQUIRED'): Promise<void> {
    const before = await this.effects.snapshot(),
      response = await this.post(signed);
    expect(response.status).toBe(status);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(code);
    expect(await this.effects.snapshot()).toEqual(before);
    this.observations.push({ status, code });
  }
  async healthy(): Promise<void> {
    expect(await this.ok(signReceipt(this.key, receiptBody('123456789', 'scope')))).toEqual({
      operation: 'scope',
      route_epoch: '0',
      blocked: false,
    });
  }
  async restore(): Promise<void> {
    await this.seed.restore(this.key);
    await this.seed.workspace(this.key, true);
  }
  async close(): Promise<void> {
    const owned = [...new Set([...this.seed.tenants, ...this.access.trackedTenantIds])];
    this.seed.tenants.splice(0, this.seed.tenants.length, ...owned);
    const failures: unknown[] = [];
    if (this.native) await historyAttempt(() => this.client.close(), failures);
    await historyAttempt(() => this.effects.cleanupLoginBuckets(this.loginBuckets), failures);
    await historyAttempt(() => this.effects.cleanupProvider(), failures);
    await historyAttempt(
      () => new HistoryState(this.access.database.admin).cleanup(this.seed.tenants),
      failures,
    );
    const login = this.login;
    if (login)
      await historyAttempt(() => this.seed.policy.cleanupBootstraps([...login.hashes]), failures);
    await historyAttempt(() => this.seed.policy.cleanup(), failures);
    await historyAttempt(() => this.access.close(), failures);
    const clean = await historyAttempt(() => this.verifyCleanup(), failures);
    await providerClosure(this.pins, {
      tenants: this.seed.tenants,
      cleanup: clean,
      exit: this.native?.exit,
      events: this.native?.providerEvents,
      bootstrapAllocations: this.login?.hashes.size ?? 0,
      observations: this.observations,
      failures: failures.length,
    });
    if (failures.length) throw new AggregateError(failures, 'Provider own cleanup failed');
    expect(this.native?.exit).toEqual({ code: 0, signal: null, forced: false });
  }
  private async verifyCleanup(): Promise<unknown> {
    const observer = await openDatabaseFixture('generated');
    try {
      const effects = new ProviderReceiptEffects(observer.admin, this.seed.tenants);
      const counts = await effects.remaining();
      const globalOwned = await effects.remainingGlobal(
        [...(this.login?.hashes ?? [])],
        this.loginBuckets,
      );
      expect(await effects.globalPlatform()).toEqual(this.globals);
      expect(counts).toHaveLength(36);
      expect(counts.every((row) => row.count === 0)).toBe(true);
      return { counts, globalOwned, unownedPlatformTablesUnchanged: 4, canonicalTableCoverage: 42 };
    } finally {
      await observer.close();
    }
  }
}
export async function openProviderReceiptFixture(): Promise<ProviderReceiptFixture> {
  const pins = await providerPins(),
    access = await openAccessFixture();
  return new ProviderReceiptFixture(access, pins);
}
