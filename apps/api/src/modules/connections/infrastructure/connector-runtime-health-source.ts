import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import type { RuntimeAllocation } from '../application/provider-account-lifecycle.js';
import {
  ConnectorRuntimeHealthSource,
  type ConnectorRuntimeHealthBinding,
} from './connector-operations-adapter.js';
import { DeploymentRuntimeInventory } from './platform-runtime-inventory.js';

const sampleLifetimeMs = 15_000;
const healthSample = z.strictObject({
  version: z.literal(1),
  allocationDigest: z.string().regex(/^[a-f0-9]{64}$/u),
  observedAtMs: z.int().positive(),
  readiness: z.enum(['ready', 'unavailable']),
});

function allocationDigest(allocation: RuntimeAllocation): string {
  // runtime-authority emits the same parsed allocation as a single JSON line.
  return createHash('sha256').update(JSON.stringify(allocation)).digest('hex');
}

function matchesIdentity(allocation: RuntimeAllocation, binding: ConnectorRuntimeHealthBinding) {
  const account = allocation.account;
  return (
    account.tenantId === binding.tenantId &&
    account.accountId === binding.accountId &&
    account.provider === binding.provider &&
    allocation.route.provider === binding.provider &&
    account.connectorId === binding.connectorId &&
    account.companyId === binding.companyId &&
    account.nativeAccountId === binding.nativeAccountId &&
    account.profile === binding.profile
  );
}

function matchesRevisions(allocation: RuntimeAllocation, binding: ConnectorRuntimeHealthBinding) {
  return (
    allocation.account.accountGeneration === binding.accountGeneration &&
    allocation.account.configRevision === binding.configVersion &&
    allocation.account.resourceRevision === binding.resourceRevision &&
    allocation.connectorSelectionVersion === binding.connectorSelectionVersion
  );
}

@Injectable()
export class AssignedConnectorRuntimeHealthSource extends ConnectorRuntimeHealthSource {
  constructor(private readonly inventory: DeploymentRuntimeInventory) {
    super();
  }

  async read(binding: ConnectorRuntimeHealthBinding, signal: AbortSignal): Promise<unknown> {
    const allocation = await this.inventory.readHealthAllocation(binding, signal);
    if (!matchesIdentity(allocation, binding) || !matchesRevisions(allocation, binding))
      return undefined;
    const digest = allocationDigest(allocation);
    const sample = healthSample.safeParse(await this.inventory.readHealthSample(allocation, signal));
    if (!sample.success || sample.data.allocationDigest !== digest) return undefined;
    const current = await this.inventory.readHealthAllocation(binding, signal);
    if (allocationDigest(current) !== digest) return undefined;
    const age = Date.now() - sample.data.observedAtMs;
    if (age < 0 || age >= sampleLifetimeMs) return undefined;
    return { binding, runtimeEpoch: current.runtimeEpoch, readiness: sample.data.readiness };
  }
}
