import { createHash, randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { MessageBoxApiError } from '@app/contracts';
import type { ProviderReceiptFixture } from './provider-receipt-fixture.js';
import { receiptBody, signReceipt, type SignedReceipt } from './provider-receipt-wire.js';
export class ProviderReceiptStorage {
  constructor(readonly f: ProviderReceiptFixture) {}
  fingerprint(key = this.f.key): string {
    return createHash('sha256')
      .update(
        JSON.stringify([
          key.provider,
          key.connectorId,
          key.companyId,
          key.nativeAccountId,
          key.profile,
        ]),
      )
      .digest('hex');
  }
  signed(peer: string, maximum = 10, epoch = 0, key = this.f.key): SignedReceipt {
    return signReceipt(key, {
      ...receiptBody(peer),
      max_message_id: maximum,
      route_epoch: String(epoch),
    });
  }
  async advance(peer: string, maximum = 10, epoch = 0, key = this.f.key): Promise<void> {
    expect(await this.f.ok(this.signed(peer, maximum, epoch, key))).toEqual({
      operation: 'receipt',
      advanced: true,
    });
  }
  rows(peer: string, key = this.f.key): ReturnType<ProviderReceiptFixture['effects']['watermark']> {
    return this.f.effects.watermark(key.tenantId, key.accountId, peer);
  }
  async seed(
    peer: string,
    input: Readonly<{ maximum: number; epoch?: number | null; fingerprint?: string | null }>,
    key = this.f.key,
  ): Promise<void> {
    if (!this.f.seed.tenants.includes(key.tenantId)) throw Error('Unowned watermark target');
    const epoch = input.epoch === undefined ? 0 : input.epoch;
    const fingerprint = input.fingerprint === undefined ? this.fingerprint(key) : input.fingerprint;
    await this.f.access.database.admin.query(
      "INSERT INTO messaging.provider_read_watermarks(id,tenant_id,account_id,external_conversation_id,max_message_id,boundary_epoch,native_identity_fingerprint,observed_at) VALUES($1,$2,$3,$4,$5,$6,$7,'2026-11-09T12:00:00Z') ON CONFLICT(tenant_id,account_id,external_conversation_id) DO UPDATE SET max_message_id=EXCLUDED.max_message_id,boundary_epoch=EXCLUDED.boundary_epoch,native_identity_fingerprint=EXCLUDED.native_identity_fingerprint",
      [randomUUID(), key.tenantId, key.accountId, peer, input.maximum, epoch, fingerprint],
    );
  }
  async boundary(peer: string, epoch: number, blocked = false): Promise<void> {
    await this.f.access.database.admin.query(
      'INSERT INTO messaging.provider_read_boundaries(id,tenant_id,account_id,external_conversation_id,epoch,blocked) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT(tenant_id,account_id,external_conversation_id) DO UPDATE SET epoch=EXCLUDED.epoch,blocked=EXCLUDED.blocked',
      [randomUUID(), this.f.key.tenantId, this.f.key.accountId, peer, epoch, blocked],
    );
  }
  async unchanged(peer: string, maximum: number): Promise<void> {
    const before = await this.f.effects.snapshot();
    expect(await this.f.ok(this.signed(peer, maximum))).toEqual({
      operation: 'receipt',
      advanced: false,
    });
    expect(await this.f.effects.snapshot()).toEqual(before);
  }
  async cas(peer: string, existing: boolean): Promise<void> {
    if (existing) await this.seed(peer, { maximum: 5 });
    const from = this.f.client.providerEvents.length;
    await this.f.client.armStorage('cas', {
      tenantId: this.f.key.tenantId,
      accountId: this.f.key.accountId,
      peer,
    });
    const pending = this.f.post(this.signed(peer, 20));
    let before: Readonly<Record<string, string>>;
    try {
      await this.f.client.storagePaused(from);
      await this.seed(peer, { maximum: 30, epoch: existing ? 1 : 0 });
      before = await this.f.effects.snapshot();
    } finally {
      await this.f.client.releaseStorage();
    }
    const response = await pending;
    expect(response.status).toBe(503);
    expect(MessageBoxApiError.parse(await response.json()).error.code).toBe(
      'DEPENDENCY_UNAVAILABLE',
    );
    expect(await this.rows(peer)).toMatchObject([{ maximum: 30, epoch: existing ? '1' : '0' }]);
    expect(await this.f.effects.snapshot()).toEqual(before);
    expect(await this.f.effects.peer(this.f.key.tenantId, this.f.key.accountId, peer)).toEqual({
      watermarks: 1,
      hints: 0,
    });
  }
}
