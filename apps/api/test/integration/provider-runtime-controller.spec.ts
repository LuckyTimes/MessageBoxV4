import { randomUUID } from 'node:crypto';
import { expect, it, vi } from 'vitest';
import { ProviderInboundUnavailableError } from '../../src/modules/connections/domain/provider-inbound.js';
import type { RuntimeAllocation } from '../../src/modules/connections/application/provider-account-lifecycle.js';
import { assignedJournalOrigin } from '../../src/modules/connections/infrastructure/assigned-provider-journal-transport.js';
import { prepareInboundBootstrap } from '../../src/modules/connections/infrastructure/provider-inbound-bootstrap.js';

it('rejects a plain assignment route before it can select locks or issue a proof', () => {
  const route = {
    purpose: 'assigned_provider_journal' as const,
    runtimeEpoch: randomUUID(),
    workspaceRevision: 1,
    origin: {
      tenantId: randomUUID(),
      accountId: randomUUID(),
      provider: 'telegram' as const,
      connectorId: 'private',
      companyId: 'company',
      nativeAccountId: randomUUID(),
      profile: 'telegram',
      nativeIdentityFingerprint: '0'.repeat(64),
      accountGeneration: 1,
      configVersion: 1,
      resourceRevision: 1,
    },
  };
  const unexpected = vi.fn((): never => {
    throw new Error('Unbound source entered the owning transaction');
  });
  expect(() =>
    prepareInboundBootstrap({
      route,
      current: unexpected,
      issue: unexpected,
      resolve: unexpected,
      revoke: unexpected,
    }),
  ).toThrow(ProviderInboundUnavailableError);
  expect(unexpected).not.toHaveBeenCalled();
});

const relayId = 'a'.repeat(64);
const volume = { id: 'api', generation: 'api-gen' };
const tunnel = {
  holderId: 'b'.repeat(64),
  namespaceId: 'net:[2]',
  gatewayId: 'c'.repeat(64),
  innerRelayId: 'd'.repeat(64),
  outerRelayId: 'e'.repeat(64),
  ipcVolume: { id: 'ipc', generation: 'ipc-gen' },
  resolver: { reference: 'resolver', sha256: 'f'.repeat(64), address: '10.25.0.1' },
  statusVolume: { id: 'status', generation: 'status-gen' },
};
const socket = { volume, path: '/api/provider.sock', apiRelayId: relayId } as const;

function allocation(route: RuntimeAllocation['route']): RuntimeAllocation {
  return {
    purpose: 'native_process_lifecycle',
    controllerId: 'posix-dir:1000:1:2',
    allocationRevision: 1,
    runtimeEpoch: randomUUID(),
    account: {
      tenantId: randomUUID(),
      namespaceId: randomUUID(),
      workspaceRevision: 1,
      provider: route.provider,
      accountId: randomUUID(),
      connectorId: route.provider,
      companyId: 'private',
      nativeAccountId: randomUUID(),
      profile: route.provider,
      nativeIdentityFingerprint: '0'.repeat(64),
      accountGeneration: 1,
      configRevision: 1,
      resourceRevision: 1,
    },
    connectorSelectionVersion: 0,
    stateVolume: { id: 'state', generation: 'state-gen' },
    registry: { reference: 'bindings', identity: 'file:1:3', revision: 1, sha256: '0'.repeat(64) },
    route,
  };
}

it.each([
  { provider: 'whatsapp', socket },
  { provider: 'max', socket, tunnel },
] satisfies RuntimeAllocation['route'][])('uses only the assigned $provider API relay', (route) => {
  const assigned = allocation(route);
  expect(assignedJournalOrigin(assigned, [relayId, '10.25.0.2'])).toBe('http://10.25.0.2:8080');
  expect(() => assignedJournalOrigin(assigned, [])).toThrow(ProviderInboundUnavailableError);
  expect(() => assignedJournalOrigin(assigned, ['b'.repeat(64), '10.25.0.2'])).toThrow(
    ProviderInboundUnavailableError,
  );
  expect(() => assignedJournalOrigin(assigned, [relayId, 'provider.internal'])).toThrow(
    ProviderInboundUnavailableError,
  );
});

it('keeps Telegram on the TCP endpoint in its own assignment', () => {
  const assigned = allocation({
    provider: 'telegram',
    tcp: { networkId: '1'.repeat(64), address: '10.25.1.2', port: 8080 },
    tunnel,
  });
  expect(assignedJournalOrigin(assigned, [])).toBe('http://10.25.1.2:8080');
  expect(() => assignedJournalOrigin(assigned, [relayId, '10.25.0.2'])).toThrow(
    ProviderInboundUnavailableError,
  );
});
