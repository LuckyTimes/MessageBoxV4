import { expect, it } from 'vitest';
import { TransactionRunner, type SavepointResult } from '#platform/database/transaction-runner';
import type { TrustedTenantBinding } from '#platform/database/transaction-scope';
import type { BackendSendResult, DispatchReadbackRecord } from '../domain/provider-outbound.js';
import type { Provider } from '../domain/provider-contract.js';
import type {
  ProviderOutboundBackend,
  LookupResult,
  EventResult,
} from '../application/provider-outbound-registration.js';
import { ProviderDispatchAuthority } from './provider-dispatch-authority.js';
import { CurrentProviderOutboundRegistration } from './provider-outbound-registration.js';

class NoTransactions extends TransactionRunner {
  override run<T>(): Promise<T> {
    throw new Error('No unit SQL');
  }
  override withSessionLocks<T>(): Promise<T> {
    throw new Error('No unit SQL');
  }
  override runWithSessionLocks<T>(): Promise<T> {
    throw new Error('No unit SQL');
  }
  override withSavepoint<T>(): Promise<SavepointResult<T>> {
    throw new Error('No unit SQL');
  }
  override assertActive(): TrustedTenantBinding {
    throw new Error('No unit scope');
  }
  override assertSessionActive(): void {
    throw new Error('No unit handle');
  }
}
function fixture() {
  return new CurrentProviderOutboundRegistration(
    new ProviderDispatchAuthority(new NoTransactions()),
  );
}
function backend(provider: Provider, references = new Set<object>()) {
  const state: {
    provider: Provider;
    nativeCalls: number;
    verifyCalls: number;
    mutateOnOwn: Provider | null;
  } = { provider, nativeCalls: 0, verifyCalls: 0, mutateOnOwn: null };
  const value: ProviderOutboundBackend = {
    get provider() {
      return state.provider;
    },
    ownsEventReference(reference) {
      if (state.mutateOnOwn !== null) state.provider = state.mutateOnOwn;
      return references.has(reference);
    },
    verifyEvent(): Promise<EventResult> {
      state.verifyCalls++;
      return Promise.resolve({ status: 'not_observed', reason: 'unsupported' });
    },
    byKey(): Promise<LookupResult> {
      state.nativeCalls++;
      return Promise.resolve({ status: 'not_observed', reason: 'unsupported' });
    },
    checkSendReadiness() {
      return Promise.resolve({ kind: 'not_ready' as const, reason: 'unavailable' as const });
    },
    send(_route, record: DispatchReadbackRecord): Promise<BackendSendResult> {
      state.nativeCalls++;
      return Promise.resolve({ kind: 'unknown', providerKey: record.providerKey });
    },
  };
  return { value, state };
}
it('R01 rejects duplicate provider slots and registration after first use', () => {
  const registry = fixture();
  const telegram = backend('telegram').value;
  registry.register(telegram);
  expect(() => {
    registry.register(backend('telegram').value);
  }).toThrow();
  expect(registry.requireBackend('telegram')).toBe(telegram);
  expect(() => {
    registry.register(backend('whatsapp').value);
  }).toThrow();
});
it('R02 enforces one private owner and a distinct dispatch evidence source', () => {
  const registry = fixture();
  const telegram = backend('telegram').value;
  registry.register(telegram);
  registry.registerMessaging047();
  expect(() => registry.registerMessaging047()).toThrow();
  expect(() => {
    registry.registerDispatchEvidenceSource(telegram);
  }).toThrow();
});
it('R03 selects one opaque reference owner without verification or native calls', () => {
  const registry = fixture();
  const reference = Object.freeze({});
  const source = backend('telegram', new Set([reference]));
  registry.register(source.value);
  expect(registry.eventSource(reference)).toMatchObject({
    source: source.value,
    evidenceKind: 'provider_receipt',
  });
  expect(source.state.verifyCalls).toBe(0);
  expect(source.state.nativeCalls).toBe(0);
  expect(() => registry.eventSource({ ...reference })).toThrow();
  expect(() => registry.eventSource('receipt-id')).toThrow();
});
it('R04 rejects ambiguous ownership across distinct provider sources', () => {
  const registry = fixture();
  const reference = Object.freeze({});
  registry.register(backend('telegram', new Set([reference])).value);
  registry.register(backend('whatsapp', new Set([reference])).value);
  expect(() => registry.eventSource(reference)).toThrow();
});
it('R05 keeps missing provider unavailable while another provider remains usable', () => {
  const registry = fixture();
  const telegram = backend('telegram').value;
  registry.register(telegram);
  expect(() => registry.requireBackend('max')).toThrow();
  expect(registry.requireBackend('telegram')).toBe(telegram);
});
it('R06 rejects the same mutable backend identity registered under a second provider', () => {
  const registry = fixture();
  const mutable = backend('telegram');
  registry.register(mutable.value);
  mutable.state.provider = 'whatsapp';
  expect(() => {
    registry.register(mutable.value);
  }).toThrow();
  expect(() => registry.requireBackend('telegram')).toThrow();
  expect(() => registry.requireBackend('whatsapp')).toThrow();
});
it('R07 rejects getter-backed provider mutation before selection and event ownership use', () => {
  const registry = fixture();
  const reference = Object.freeze({});
  const mutable = backend('telegram', new Set([reference]));
  const healthyReference = Object.freeze({});
  const healthy = backend('whatsapp', new Set([healthyReference]));
  registry.register(mutable.value);
  registry.register(healthy.value);
  mutable.state.provider = 'max';
  expect(() => registry.eventSource(reference)).toThrow();
  expect(() => registry.requireBackend('telegram')).toThrow();
  expect(registry.eventSource(healthyReference).source).toBe(healthy.value);
  expect(mutable.state.verifyCalls).toBe(0);
  expect(mutable.state.nativeCalls).toBe(0);
});

it('R08 revalidates the selected slot after a getter-backed source mutates during ownership checking', () => {
  const registry = fixture();
  const reference = Object.freeze({});
  const mutable = backend('telegram', new Set([reference]));
  registry.register(mutable.value);
  mutable.state.mutateOnOwn = 'max';
  expect(() => registry.eventSource(reference)).toThrow();
  expect(mutable.state.verifyCalls).toBe(0);
});
