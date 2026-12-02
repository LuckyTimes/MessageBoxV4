import { expect } from 'vitest';
import {
  MessageBoxApiError,
  MessageBoxPrivateProviderReadResponse,
  MessageBoxHistoryResponse,
} from '@app/contracts';
import { ProviderReceiptStorage } from './provider-receipt-storage-support.js';
import { ProviderBoundarySupport, type ProviderRoute } from './provider-receipt-boundary.js';
import { providerLockWitness } from './provider-receipt-native-witness.js';
import type { ProviderReceiptFixture } from './provider-receipt-fixture.js';
import type {
  ProviderNativeEvent,
  ProviderRaceMode,
  ProviderRaceTarget,
} from './provider-receipt-native-client.js';
export type PendingProviderResponse = Promise<
  Readonly<{ response: Response }> | Readonly<{ error: unknown }>
>;
export class ProviderRaceSupport {
  readonly storage: ProviderReceiptStorage;
  readonly boundary: ProviderBoundarySupport;
  private readonly pending: PendingProviderResponse[] = [];
  constructor(readonly f: ProviderReceiptFixture) {
    this.storage = new ProviderReceiptStorage(f);
    this.boundary = new ProviderBoundarySupport(f);
  }
  target(c: ProviderRoute): ProviderRaceTarget {
    return {
      tenantId: this.f.key.tenantId,
      accountId: this.f.key.accountId,
      subjectId: c.subject.id,
      peer: c.peer,
      cookie: this.f.principal.cookie,
    };
  }
  arm(c: ProviderRoute, mode: ProviderRaceMode): Promise<void> {
    return this.f.client.armRace(mode, this.target(c));
  }
  start(request: Promise<Response>): PendingProviderResponse {
    const pending = request.then(
      (response) => ({ response }),
      (error: unknown) => ({ error }),
    );
    this.pending.push(pending);
    return pending;
  }
  receipt(c: ProviderRoute, maximum = 10, epoch = 0): PendingProviderResponse {
    return this.start(this.f.post(this.storage.signed(c.peer, maximum, epoch)));
  }
  async response(pending: PendingProviderResponse): Promise<Response> {
    const result = await pending;
    if ('error' in result) throw result.error;
    return result.response;
  }
  async accepted(pending: PendingProviderResponse, advanced: boolean): Promise<void> {
    const response = await this.response(pending);
    expect(response.status).toBe(200);
    expect(MessageBoxPrivateProviderReadResponse.parse(await response.json())).toEqual({
      operation: 'receipt',
      advanced,
    });
  }
  async denied(pending: PendingProviderResponse, status: number, code: string): Promise<void> {
    const response = await this.response(pending);
    expect(response.status).toBe(status);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(code);
  }
  paused(from: number): Promise<ProviderNativeEvent> {
    return this.f.client.raceEvent('race-paused', from);
  }
  history(c: ProviderRoute): PendingProviderResponse {
    return this.start(
      fetch(this.f.client.base + '/api/v1/subjects/' + c.subject.id + '/history', {
        headers: this.boundary.headers(this.f.principal),
        signal: AbortSignal.timeout(3500),
      }),
    );
  }
  async page(pending: PendingProviderResponse): Promise<MessageBoxHistoryResponse> {
    const response = await this.response(pending);
    expect(response.status).toBe(200);
    return MessageBoxHistoryResponse.parse(await response.json());
  }
  async finish(): Promise<void> {
    await this.f.client.clearRace();
    await Promise.all(this.pending.splice(0));
    await this.f.restore();
  }
  async pair(c: ProviderRoute, firstMax: number, secondMax: number): Promise<void> {
    await this.arm(c, 'receipt-pause');
    const from = this.f.client.providerEvents.length,
      first = this.receipt(c, firstMax);
    const holder = await this.paused(from),
      second = this.receipt(c, secondMax);
    try {
      await providerLockWitness(this.f, {
        route: c,
        rank: 40,
        holder,
        mode: 'exclusive',
        waitingMode: 'exclusive',
        from,
      });
    } finally {
      await this.f.client.releaseRace('owner');
    }
    await this.accepted(first, true);
    await this.accepted(second, secondMax > firstMax);
    expect(await this.storage.rows(c.peer)).toMatchObject([
      { maximum: Math.max(firstMax, secondMax) },
    ]);
    expect(await this.f.effects.peer(this.f.key.tenantId, this.f.key.accountId, c.peer)).toEqual({
      watermarks: 1,
      hints: secondMax > firstMax ? 2 : 1,
    });
  }
  async accountFence(c: ProviderRoute, change: 'generation' | 'binding'): Promise<void> {
    const from = this.f.client.providerEvents.length;
    const holder = await this.f.client.holdRace('account', this.target(c));
    const request = this.receipt(c),
      before = await this.f.effects.snapshot();
    try {
      await providerLockWitness(this.f, {
        route: c,
        rank: 20,
        holder,
        mode: 'exclusive',
        waitingMode: 'shared',
        from,
      });
      await this.f.seed.account(this.f.key, change);
    } finally {
      await this.f.client.releaseRace('holder');
    }
    await this.denied(request, 404, 'RESOURCE_UNAVAILABLE');
    expect(await this.f.client.raceEvent('holder-done', from)).toMatchObject({ denied: false });
    expect(await this.f.effects.snapshot()).toEqual(before);
    await this.f.restore();
  }
  async tenantFence(c: ProviderRoute): Promise<void> {
    const from = this.f.client.providerEvents.length;
    const holder = await this.f.client.holdRace('tenant', this.target(c));
    const before = await this.f.effects.snapshot(),
      request = this.receipt(c);
    try {
      await providerLockWitness(this.f, {
        route: c,
        rank: 10,
        holder,
        mode: 'exclusive',
        waitingMode: 'shared',
        from,
      });
      await this.f.seed.workspace(this.f.key, false);
    } finally {
      await this.f.client.releaseRace('holder');
    }
    await this.denied(request, 404, 'RESOURCE_UNAVAILABLE');
    expect(await this.f.client.raceEvent('holder-done', from)).toMatchObject({
      denied: true,
      code: 'RESOURCE_UNAVAILABLE',
    });
    expect(await this.f.effects.snapshot()).toEqual(before);
  }
}
