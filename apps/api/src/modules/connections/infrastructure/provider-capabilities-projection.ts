import { MessageBoxProvider, MessageBoxProviderCapabilitiesResponse } from '@app/contracts';
import { DatabaseUnavailableError } from '#platform/database/transaction-runner';
import type { ProviderAccount } from '../domain/provider-accounts.js';
import type {
  CapabilityContext,
  CapabilityFact,
  ProviderObservationResult,
  ProviderPort,
  ServerBoundAccount,
  Provider,
} from '../domain/provider-contract.js';
import { preservationFor, providerObligationRows } from './provider-capabilities.matrix.js';

type Availability = NonNullable<MessageBoxProviderCapabilitiesResponse['availability']>;
type DiagnosticCode = NonNullable<MessageBoxProviderCapabilitiesResponse['diagnostic']>['code'];
export interface CapturedCapabilities {
  readonly availability: Availability;
  readonly result?: ProviderObservationResult;
  readonly observedAt?: string;
}
function providerContexts(provider: Provider): readonly CapabilityContext[] {
  return providerObligationRows(provider).flatMap((row) =>
    row[1].flatMap((operation) =>
      row[3].map((chatKind) => Object.freeze({ operation, direction: row[2], chatKind })),
    ),
  );
}
function contexts(): readonly CapabilityContext[] {
  const cells = new Map<string, CapabilityContext>();
  for (const provider of MessageBoxProvider.options) {
    for (const cell of providerContexts(provider)) cells.set(JSON.stringify(cell), cell);
  }
  return Object.freeze([...cells].sort(([a], [b]) => a.localeCompare(b)).map(([, cell]) => cell));
}
export const providerCapabilityContexts = contexts();
function localAvailability(account: ProviderAccount): Availability | undefined {
  if (!account.enabled) return 'disabled';
  if (!account.nativeBinding) return 'unbound';
  if (account.nativeConnected === null) return 'unknown';
  if (!account.nativeConnected) return 'disconnected';
  return undefined;
}
function binding(account: ProviderAccount): ServerBoundAccount {
  const native = account.nativeBinding;
  if (!native) throw new DatabaseUnavailableError();
  return Object.freeze({
    tenantId: account.tenantId,
    accountId: account.id,
    provider: account.provider,
    companyId: native.companyId,
    connectorId: native.connectorId,
    nativeAccountId: native.nativeAccountId,
    resourceRevision: account.resourceRevision,
    accountGeneration: account.accountGeneration,
    configVersion: account.configVersion,
    enabled: account.enabled,
    connected: account.nativeConnected === true,
    profile: native.profile,
    privateCredentialRef: native.credentialRef,
  });
}
function requireActiveRead(signal: AbortSignal): void {
  if (signal.aborted) throw new DatabaseUnavailableError();
}
export async function captureCapabilities(
  account: ProviderAccount,
  port: ProviderPort,
  signal: AbortSignal,
): Promise<CapturedCapabilities> {
  requireActiveRead(signal);
  const availability = localAvailability(account);
  if (availability) return Object.freeze({ availability });
  const result = await port.readCapabilities(binding(account), signal);
  requireActiveRead(signal);
  if (result.status === 'cancelled') throw new DatabaseUnavailableError();
  if (result.status === 'observed')
    return Object.freeze({
      availability: 'observed',
      result,
      observedAt: new Date().toISOString(),
    });
  return Object.freeze({
    availability:
      result.status === 'invalid_observation' ? 'invalid_observation' : 'provider_unavailable',
    result,
  });
}
function unobservedFacts(account: ProviderAccount): readonly CapabilityFact[] {
  return providerCapabilityContexts.map((context) => {
    const preservation = preservationFor(account.provider, context);
    return Object.freeze({
      ...context,
      support: null,
      advertisedSupport: null,
      preservationSupport: preservation.support,
      readiness: 'unknown',
      reason: 'not_observed',
      provenance: 'unknown',
      presence: 'unobserved',
      obligationIds: preservation.obligationIds,
    });
  });
}
function diagnosticCode(observation: CapturedCapabilities): DiagnosticCode {
  if (observation.result?.reason === 'provider_not_configured') return 'PROVIDER_NOT_CONFIGURED';
  const codes: Readonly<Record<Availability, DiagnosticCode>> = {
    observed: 'CAPABILITIES_OBSERVED',
    disabled: 'ACCOUNT_DISABLED',
    unbound: 'ACCOUNT_UNBOUND',
    disconnected: 'ACCOUNT_DISCONNECTED',
    unknown: 'ACCOUNT_OBSERVATION_UNKNOWN',
    provider_unavailable: 'PROVIDER_UNAVAILABLE',
    invalid_observation: 'INVALID_PROVIDER_OBSERVATION',
  };
  return codes[observation.availability];
}
export function projectCapabilities(
  account: ProviderAccount,
  observation: CapturedCapabilities,
): MessageBoxProviderCapabilitiesResponse {
  const observed = observation.availability === 'observed';
  const result = observation.result;
  const httpStatus = result?.httpStatus;
  return MessageBoxProviderCapabilitiesResponse.parse({
    schemaVersion: 1,
    accountId: account.id,
    provider: account.provider,
    accountGeneration: account.accountGeneration,
    configVersion: account.configVersion,
    resourceRevision: account.resourceRevision,
    observation: observed ? 'observed' : 'not_observed',
    availability: observation.availability,
    ...(observation.observedAt === undefined ? {} : { observedAt: observation.observedAt }),
    facts: result?.status === 'observed' ? result.facts : unobservedFacts(account),
    diagnostic: {
      level: observed ? 'info' : 'warning',
      operation: 'capabilities.read',
      direction: 'not_applicable',
      outcome: observed ? 'observed' : 'unavailable',
      code: diagnosticCode(observation),
      ...(httpStatus === undefined ? {} : { httpStatus }),
    },
  });
}
