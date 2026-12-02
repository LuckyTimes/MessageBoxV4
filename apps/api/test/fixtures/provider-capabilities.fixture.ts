import {
  ProviderCapabilityTransport,
  type ServerBoundAccount,
  type CapabilityContext,
  type CapabilityFact,
  type CapabilityReadEnvelope,
  type CapabilityReadResult,
  type ProviderObservationResult,
  type Provider,
} from '../../src/modules/connections/domain/provider-contract.js';
import { ProviderContractAdapter } from '../../src/modules/connections/infrastructure/provider-contract-adapter.js';

export function rawCapabilities(patch: Readonly<Record<string, unknown>> = {}): unknown {
  return {
    qr_auth: true,
    resolve_phone: true,
    resolve_username: true,
    start_conversation: true,
    history: true,
    documents: true,
    voice_messages: true,
    delivery_receipts: false,
    read_receipts: true,
    max_document_bytes: null,
    max_text_chars: 4096,
    allowed_mime_types: null,
    ...patch,
  };
}
export function boundAccount(patch: Partial<ServerBoundAccount> = {}): ServerBoundAccount {
  return {
    tenantId: '10000000-0000-4000-8000-000000000001',
    accountId: '20000000-0000-4000-8000-000000000001',
    provider: 'telegram',
    companyId: 'private-company',
    nativeAccountId: '-009007199254740993',
    accountGeneration: 0,
    configVersion: 0,
    resourceRevision: 1,
    connectorId: 'private-connector',
    enabled: true,
    connected: true,
    profile: 'v3:c5148946340d06c9549ea3a539daab723c88fad5:telegram',
    privateCredentialRef: 'private-reference',
    ...patch,
  };
}
export function context(
  operation = 'message.text',
  direction: CapabilityContext['direction'] = 'outgoing',
  chatKind: CapabilityContext['chatKind'] = 'direct',
): CapabilityContext {
  return { operation, direction, chatKind };
}
/** Synthetic read-only transport: no accounts registered and no sockets or provider process. */
export class SyntheticCapabilityTransport extends ProviderCapabilityTransport {
  readonly reads: ServerBoundAccount[] = [];
  payload: unknown = rawCapabilities({ outgoing: { text: true } });
  envelopePatch: Partial<CapabilityReadEnvelope> = {};
  unavailable = false;
  fail = false;
  afterRead: (() => void) | undefined;
  override readCapabilities(
    binding: ServerBoundAccount,
    _signal: AbortSignal,
  ): Promise<CapabilityReadResult> {
    this.reads.push(binding);
    this.afterRead?.();
    if (this.fail) return Promise.reject(new Error('private-token-and-url'));
    if (this.unavailable) return Promise.resolve({ status: 'unavailable' });
    return Promise.resolve({
      status: 'observed',
      envelope: {
        provider: binding.provider,
        accountId: binding.accountId,
        companyId: binding.companyId,
        profile: binding.profile,
        payload: this.payload,
        ...this.envelopePatch,
      },
    });
  }
}
export async function readFacts(
  payload: unknown,
  contexts: readonly CapabilityContext[],
  patch: Partial<ServerBoundAccount> = {},
): Promise<readonly CapabilityFact[]> {
  const transport = new SyntheticCapabilityTransport();
  transport.payload = payload;
  const result = await new ProviderContractAdapter(transport, contexts).readCapabilities(
    boundAccount(patch),
    new AbortController().signal,
  );
  if (result.status !== 'observed') throw new Error('Synthetic observation was not accepted');
  return result.facts;
}
export function runRead(
  transport: SyntheticCapabilityTransport,
  patch: Partial<ServerBoundAccount> = {},
  signal = new AbortController().signal,
): Promise<ProviderObservationResult> {
  return new ProviderContractAdapter(transport, [context()]).readCapabilities(
    boundAccount(patch),
    signal,
  );
}
interface NormalizationCase {
  readonly id: string;
  readonly payload: unknown;
  readonly context: CapabilityContext;
  readonly provider?: Provider;
  readonly profile?: string;
  readonly expected: Partial<CapabilityFact>;
}
// Raw/expected cases are hand-authored; production preservation tables are never the oracle.
export const normalizationCases: readonly NormalizationCase[] = [
  {
    id: 'A8-01 explicit true',
    payload: rawCapabilities({ outgoing: { text: true } }),
    context: context(),
    expected: { support: true, advertisedSupport: true, presence: 'explicit' },
  },
  {
    id: 'A8-02 explicit false',
    payload: rawCapabilities({ outgoing: { text: false } }),
    context: context(),
    expected: { support: false, advertisedSupport: false, presence: 'explicit' },
  },
  {
    id: 'A8-03 explicit null',
    payload: rawCapabilities({ outgoing: { text: null } }),
    context: context(),
    expected: { support: null, presence: 'explicit' },
  },
  {
    id: 'A8-04 missing field',
    payload: rawCapabilities({ outgoing: {} }),
    context: context(),
    expected: { support: null, presence: 'absent' },
  },
  {
    id: 'A8-05 empty map blocks legacy',
    payload: rawCapabilities({ outgoing: {} }),
    context: context('message.document'),
    expected: { support: null, presence: 'absent' },
  },
  {
    id: 'A8-06 false blocks legacy',
    payload: rawCapabilities({ outgoing: { document: false } }),
    context: context('message.document'),
    expected: { support: false, presence: 'explicit' },
  },
  {
    id: 'A8-07 null blocks legacy',
    payload: rawCapabilities({ outgoing: { document: null } }),
    context: context('message.document'),
    expected: { support: null, presence: 'explicit' },
  },
  {
    id: 'A8-08 partial map blocks legacy',
    payload: rawCapabilities({ outgoing: { document: true } }),
    context: context('message.voice'),
    expected: { support: null, presence: 'absent' },
  },
  {
    id: 'A8-09 directions independent',
    payload: rawCapabilities({ incoming: { document: true }, outgoing: {} }),
    context: context('message.document'),
    expected: { support: null, presence: 'absent' },
  },
  {
    id: 'A8-10 unknown profile',
    payload: rawCapabilities(),
    profile: 'unreviewed',
    context: context('message.document'),
    expected: { support: null, provenance: 'unknown' },
  },
  {
    id: 'A8-11 reviewed direct legacy',
    payload: rawCapabilities(),
    context: context('message.document'),
    expected: { support: true, provenance: 'legacy_profile' },
  },
  {
    id: 'A8-12 reviewed direct text',
    payload: rawCapabilities(),
    context: context(),
    expected: { support: true, provenance: 'legacy_profile' },
  },
  {
    id: 'A8-13 unresolved group stays unknown',
    payload: rawCapabilities({ outgoing: { text: true } }),
    context: context('message.text', 'outgoing', 'group'),
    expected: { support: null, preservationSupport: null, advertisedSupport: true },
  },
  {
    id: 'A8-14 TG photo restriction',
    payload: rawCapabilities({ incoming: { image: true } }),
    context: context('message.image', 'incoming'),
    expected: { support: false, preservationSupport: false, advertisedSupport: true },
  },
];
