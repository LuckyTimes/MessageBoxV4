import { createHash, createHmac, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  MessageBoxPrivateProviderReadRequest,
  MessageBoxPrivateProviderReadPath,
} from '@app/contracts';
import { AppConfig } from '#platform/config/app-config';
import type { ProviderReceiptKey } from '#platform/config/env.schema';
import {
  ProviderReceiptAuthenticationError,
  type ProviderReceiptClaims,
  type ProviderReceiptRequest,
} from '../application/provider-receipt-authority.js';

type AuthenticatedReceipt = Readonly<{
  key: ProviderReceiptKey;
  claims: ProviderReceiptClaims;
  timestamp: number;
  expiresAt: number;
}>;

function parseClaims(body: Buffer): ProviderReceiptClaims {
  try {
    const input: unknown = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(body));
    const parsed = MessageBoxPrivateProviderReadRequest.safeParse(input);
    if (!parsed.success) throw new ProviderReceiptAuthenticationError();
    // Zod's fixed shape order is also the required wire order, including branch-only fields.
    if (!body.equals(Buffer.from(JSON.stringify(parsed.data))))
      throw new ProviderReceiptAuthenticationError();
    return Object.freeze(parsed.data);
  } catch {
    throw new ProviderReceiptAuthenticationError();
  }
}
function uniqueHeaders(raw: readonly string[]): Map<string, string> {
  const result = new Map<string, string>();
  if (raw.length % 2 !== 0) throw new ProviderReceiptAuthenticationError();
  for (let index = 0; index < raw.length; index += 2) {
    const name = raw[index]?.toLowerCase();
    const value = raw[index + 1];
    if (!name || value === undefined || result.has(name))
      throw new ProviderReceiptAuthenticationError();
    result.set(name, value);
  }
  return result;
}
function headers(request: ProviderReceiptRequest, size: number): Map<string, string> {
  if (
    request.method !== 'POST' ||
    request.path !== MessageBoxPrivateProviderReadPath ||
    size > 16384
  )
    throw new ProviderReceiptAuthenticationError();
  const result = uniqueHeaders(request.rawHeaders);
  if (
    result.has('transfer-encoding') ||
    result.has('content-encoding') ||
    result.get('content-type') !== 'application/json' ||
    result.get('content-length') !== String(size)
  )
    throw new ProviderReceiptAuthenticationError();
  return result;
}
function timestamp(value: string | undefined): number {
  if (!value || !/^(0|[1-9][0-9]*)$/u.test(value)) throw new ProviderReceiptAuthenticationError();
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || Math.abs(Date.now() / 1000 - parsed) > 300)
    throw new ProviderReceiptAuthenticationError();
  return parsed;
}
function verifySignature(
  input: Readonly<{
    key: ProviderReceiptKey;
    timestamp: string;
    signature: string | undefined;
    body: Buffer;
  }>,
): void {
  if (!input.signature || !/^[A-Za-z0-9_-]{43}$/u.test(input.signature))
    throw new ProviderReceiptAuthenticationError();
  const actual = Buffer.from(input.signature, 'base64url');
  if (actual.length !== 32 || actual.toString('base64url') !== input.signature)
    throw new ProviderReceiptAuthenticationError();
  const domain = [
    'messagebox-provider-read-v1',
    'POST',
    MessageBoxPrivateProviderReadPath,
    input.key.keyId,
    input.timestamp,
    createHash('sha256').update(input.body).digest('hex'),
  ].join('\n');
  const expected = createHmac('sha256', Buffer.from(input.key.secret, 'base64url'))
    .update(domain)
    .digest();
  if (!timingSafeEqual(actual, expected)) throw new ProviderReceiptAuthenticationError();
}
@Injectable()
export class ProviderReceiptAuthentication {
  private readonly proofs = new WeakMap<object, AuthenticatedReceipt>();
  constructor(private readonly config: AppConfig) {}
  authenticate(request: ProviderReceiptRequest): object {
    if (request.body.byteLength > 16384) throw new ProviderReceiptAuthenticationError();
    const body = Buffer.from(request.body);
    const fields = headers(request, body.length);
    const keyId = fields.get('x-messagebox-receipt-key-id');
    const key = this.config.providerReceiptKeys.find((candidate) => candidate.keyId === keyId);
    if (!key) throw new ProviderReceiptAuthenticationError();
    const signedAt = timestamp(fields.get('x-messagebox-receipt-timestamp'));
    verifySignature({
      key,
      timestamp: String(signedAt),
      body,
      signature: fields.get('x-messagebox-receipt-signature'),
    });
    const claims = parseClaims(body);
    const proof = Object.freeze({});
    this.proofs.set(
      proof,
      Object.freeze({
        key,
        claims,
        timestamp: signedAt,
        expiresAt: Math.min(signedAt + 300, Date.now() / 1000 + 300),
      }),
    );
    return proof;
  }
  owns(proof: unknown): proof is object {
    return typeof proof === 'object' && proof !== null && this.proofs.has(proof);
  }
  read(proof: unknown): AuthenticatedReceipt {
    const value = this.owns(proof) ? this.proofs.get(proof) : undefined;
    if (
      !value ||
      Date.now() / 1000 > value.expiresAt ||
      Math.abs(Date.now() / 1000 - value.timestamp) > 300
    )
      throw new ProviderReceiptAuthenticationError();
    return value;
  }
}
