import type { ProviderOutboundBackend, EventCandidate } from '#modules/connections';
interface ControlledOutboundState {
  epoch: string;
  outcome: string;
  sends: number;
  capabilityReads: number;
  support: boolean;
  provider: 'telegram' | 'max' | 'whatsapp';
  lookupEnabled: boolean;
  lookupMismatch: boolean;
  lookups: number;
  events: WeakMap<object, EventCandidate>;
}
export function controlledOutboundState(): ControlledOutboundState {
  return {
    epoch: 'controlled-epoch',
    outcome: 'accepted',
    sends: 0,
    capabilityReads: 0,
    support: true,
    provider: 'telegram',
    lookupEnabled: false,
    lookupMismatch: false,
    lookups: 0,
    events: new WeakMap<object, EventCandidate>(),
  };
}
export function controlledBackend(
  state: ReturnType<typeof controlledOutboundState>,
): ProviderOutboundBackend {
  return {
    get provider() {
      return state.provider;
    },
    byKey: (_route, snapshot) => {
      state.lookups++;
      if (!state.lookupEnabled)
        return Promise.resolve({ status: 'not_observed', reason: 'unsupported' });
      return Promise.resolve({
        status: 'observed',
        candidate: {
          snapshot: state.lookupMismatch
            ? { ...snapshot, accountGeneration: snapshot.accountGeneration + 1 }
            : snapshot,
          issuerId: 'controlled-provider',
          eventId: 'controlled-native-checkpoint',
          externalId: 'controlled-native-id',
          outcome: 'accepted',
          failureReason: null,
          failureRetryable: false,
          deliverySupported: null,
          deliveryNote: 'delivery_unverified',
        },
      });
    },
    ownsEventReference: (reference) => state.events.has(reference),
    verifyEvent: (reference) => {
      const candidate = state.events.get(reference);
      return Promise.resolve(
        candidate
          ? { status: 'observed', candidate }
          : { status: 'not_observed', reason: 'unsupported' },
      );
    },
    checkSendReadiness: () => Promise.resolve({ kind: 'ready', runtimeEpoch: state.epoch }),
    send: (_route, record, epoch) => {
      state.sends++;
      if (epoch !== state.epoch || state.outcome !== 'accepted')
        return Promise.resolve({ kind: 'unknown', providerKey: record.providerKey });
      return Promise.resolve({
        kind: 'accepted',
        providerKey: record.providerKey,
        externalId: 'controlled-native-id',
      });
    },
  };
}
