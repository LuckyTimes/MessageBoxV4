import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { NestFactory } from '@nestjs/core';
import { ConnectionsModule, ProviderReceiptAuthority } from '#modules/connections';
import { TransactionRunner } from '#platform/database/transaction-runner';
import { TenantAdmissionRegistry } from '#platform/database/tenant-admission';
import { NativeAccountServiceAdmission } from '#platform/database/native-account-service';
import type { ProviderReceiptKey } from '../../src/platform/config/env.schema.js';
import { receiptBody, receiptPath, signReceipt } from './provider-receipt-wire.js';
import type { ServiceContext } from './native-account-service-cases.js';

async function receiptApp(key: ProviderReceiptKey) {
  const previous = process.env['MESSAGEBOX_PROVIDER_RECEIPT_KEYS'];
  process.env['MESSAGEBOX_PROVIDER_RECEIPT_KEYS'] = JSON.stringify([key]);
  try {
    return await NestFactory.createApplicationContext(ConnectionsModule, {
      logger: false,
      abortOnError: false,
    });
  } finally {
    if (previous === undefined) delete process.env['MESSAGEBOX_PROVIDER_RECEIPT_KEYS'];
    else process.env['MESSAGEBOX_PROVIDER_RECEIPT_KEYS'] = previous;
  }
}
export async function serviceReceiptCases(c: ServiceContext): Promise<void> {
  const origin = c.h.facade.resolve(c.proof).origin;
  const key: ProviderReceiptKey = {
    keyId: 'native020-receipt-regression',
    secret: randomBytes(32).toString('base64url'),
    tenantId: origin.tenantId,
    accountId: origin.accountId,
    provider: 'telegram',
    connectorId: origin.connectorId,
    companyId: origin.companyId,
    nativeAccountId: origin.nativeAccountId,
    profile: origin.profile,
    credentialRef: 'controlled-ref',
  };
  const app = await receiptApp(key);
  try {
    const receipt = app.get(ProviderReceiptAuthority);
    const runner = app.get(TransactionRunner);
    const native = app.get(NativeAccountServiceAdmission);
    const signed = signReceipt(key, { ...receiptBody(), account_generation: '1' });
    const input = {
      method: 'POST',
      path: receiptPath,
      body: signed.body,
      rawHeaders: Object.entries(signed.headers).flat(),
    };
    const proof = receipt.authenticate(input);
    assert.equal(native.owns(proof), false);
    assert.throws(() => native.resolve(proof));
    assert.equal(native.owns(c.proof), false);
    assert.throws(() => app.get(TenantAdmissionRegistry).resolve(c.proof));
    const binding = app.get(TenantAdmissionRegistry).resolve(proof);
    assert.equal(binding.actorId, 'provider-receipt:' + key.keyId);
    const plan = receipt.plan(proof);
    await runner.run({ admission: proof, ...plan }, async (scope) => {
      assert.equal((await receipt.revalidate(scope, proof, 'receipt')).purpose, 'receipt');
      await assert.rejects(native.revalidate(scope, proof));
    });
    c.results.push(
      'actual second production DI/PG signed receipt branch preserved; foreign native proof and service purpose denied',
    );
    for (const candidate of [{ ...proof }, JSON.parse(JSON.stringify(proof)), c.proof]) {
      assert.throws(() => receipt.plan(candidate));
    }
    assert.throws(() => receipt.authenticate({ ...input, body: Buffer.from('{}') }));
    c.results.push('receipt copied/serialized/native proof and tampered signature denied');
  } finally {
    await app.close();
  }
}
