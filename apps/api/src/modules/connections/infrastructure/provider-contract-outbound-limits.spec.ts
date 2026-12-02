import { expect, it } from 'vitest';
import {
  ProviderCapabilityTransport,
  type CapabilityReadResult,
  type ServerBoundAccount,
} from '../domain/provider-contract.js';
import { ProviderContractAdapter, parseObservation } from './provider-contract-adapter.js';

const raw = {
  qr_auth: null,
  resolve_phone: null,
  resolve_username: null,
  start_conversation: null,
  history: null,
  documents: true,
  delivery_receipts: false,
  read_receipts: false,
  max_document_bytes: 1024,
  max_text_chars: 100,
  allowed_mime_types: ['audio/ogg'],
  outgoing: { text: true, document: true, voice: true },
};
const binding: ServerBoundAccount = {
  tenantId: '00000000-0000-4000-8000-000000000001',
  accountId: '00000000-0000-4000-8000-000000000002',
  provider: 'telegram',
  companyId: 'unit-company',
  connectorId: 'unit-connector',
  nativeAccountId: 'unit-native',
  resourceRevision: 1,
  accountGeneration: 1,
  configVersion: 1,
  enabled: true,
  connected: true,
  profile: 'unit-profile',
  privateCredentialRef: 'unit-ref',
};
class Transport extends ProviderCapabilityTransport {
  override readCapabilities(): Promise<CapabilityReadResult> {
    return Promise.resolve({
      status: 'observed',
      envelope: {
        provider: binding.provider,
        accountId: binding.accountId,
        companyId: binding.companyId,
        profile: binding.profile,
        payload: raw,
      },
    });
  }
}
it('L01 preserves existing strict text and MIME limits through normalization without changing readiness', async () => {
  const adapter = new ProviderContractAdapter(new Transport(), [
    { operation: 'message.text', direction: 'outgoing', chatKind: 'direct' },
  ]);
  const result = await adapter.readCapabilities(binding, new AbortController().signal);
  expect(result.status).toBe('observed');
  if (result.status !== 'observed') throw new Error('Missing observed fixture result');
  expect(result.sendLimits).toEqual({
    maxTextCharacters: 100,
    allowedMimeTypes: ['audio/ogg'],
    provenance: 'advertised',
  });
  expect(result.facts[0]?.readiness).toBe('unknown');
  expect(Object.isFrozen(result.sendLimits?.allowedMimeTypes)).toBe(true);
});
it('L02 keeps null numeric and MIME data unknown and rejects an invalid strict response', () => {
  expect(
    parseObservation({ ...raw, max_text_chars: null, allowed_mime_types: null }),
  ).toMatchObject({
    maxTextCharacters: null,
    allowedMimeTypes: null,
  });
  expect(parseObservation({ ...raw, max_text_chars: -1 })).toBeUndefined();
  expect(parseObservation({ ...raw, allowed_mime_types: 'audio/ogg' })).toBeUndefined();
  expect(parseObservation({ ...raw, unexpected: true })).toBeUndefined();
});
