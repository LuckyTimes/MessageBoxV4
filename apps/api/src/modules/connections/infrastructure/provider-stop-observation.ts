import type { StopSnapshot } from '../domain/provider-account-lifecycle.js';
import { ProviderAccountUnavailableError } from '../domain/provider-accounts.js';
import { Injectable } from '@nestjs/common';
import {
  ProviderCapabilityTransport,
  type ServerBoundAccount,
} from '../domain/provider-contract.js';
import { parseObservation } from './provider-contract-adapter.js';

@Injectable()
export class ProviderStopObservation {
  constructor(private readonly transport: ProviderCapabilityTransport) {}
  async support(
    binding: ServerBoundAccount,
    signal: AbortSignal,
  ): Promise<Readonly<{
    supported: boolean;
    selectionVersion: number | undefined;
  }> | null> {
    const response = await this.transport.readCapabilities(binding, signal);
    if (response.status !== 'observed' || signal.aborted) return null;
    const envelope = response.envelope;
    if (
      envelope.provider !== binding.provider ||
      envelope.accountId !== binding.accountId ||
      envelope.companyId !== binding.companyId ||
      envelope.profile !== binding.profile
    )
      return null;
    const observation = parseObservation(envelope.payload);
    const supported = observation?.flags['lifecycle_stop'];
    return typeof supported === 'boolean'
      ? { supported, selectionVersion: response.connectorSelectionVersion }
      : null;
  }
}

export function stopBinding(snapshot: StopSnapshot): ServerBoundAccount {
  const account = snapshot.account;
  const native = account.nativeBinding;
  if (!native) throw new ProviderAccountUnavailableError();
  return {
    tenantId: account.tenantId,
    accountId: account.id,
    provider: account.provider,
    companyId: native.companyId,
    connectorId: native.connectorId,
    privateCredentialRef: native.credentialRef,
    nativeAccountId: native.nativeAccountId,
    profile: native.profile,
    resourceRevision: account.resourceRevision,
    accountGeneration: account.accountGeneration,
    configVersion: account.configVersion,
    enabled: account.enabled,
    connected: account.nativeConnected === true,
  };
}
