import { afterAll, beforeAll, expect, it } from 'vitest';
import { inboundAckFence } from '../fixtures/inbound-ingest-ack-fence.js';
import { inboundInitialCases } from '../fixtures/inbound-ingest-basic.js';
import { inboundBoundaryCases } from '../fixtures/inbound-ingest-boundaries.js';
import { inboundEventCases } from '../fixtures/inbound-ingest-events.js';
import { inboundFaultCases } from '../fixtures/inbound-ingest-faults.js';
import { inboundExistingCanonicalCases } from '../fixtures/inbound-ingest-existing-canonical.js';
import { inboundIntegrityCases } from '../fixtures/inbound-ingest-integrity.js';
import { inboundLifecycleCases } from '../fixtures/inbound-ingest-lifecycle.js';
import {
  openInboundHttpFixture,
  type InboundHttpFixture,
} from '../fixtures/inbound-ingest-http.js';
import { inboundMediaFault } from '../fixtures/inbound-ingest-media-fault.js';
import { inboundNamespaceCases } from '../fixtures/inbound-ingest-namespaces.js';
import { inboundProviderCases } from '../fixtures/inbound-ingest-provider-cases.js';

type Scenario = (fixture: InboundHttpFixture, witnesses: string[]) => Promise<void>;
const cases: readonly (readonly [string, Scenario, number])[] = [
  ['PF-01 commit before ACK and canonical replay', inboundInitialCases, 4],
  ['PF-01 rollback, ambiguous commit, lost ACK and lease recovery', inboundFaultCases, 8],
  ['PF-03 serialize account disable with the ACK fence', inboundAckFence, 1],
  ['PF-04 ordering and PF-07 monotonic inbound Telegram read watermark', inboundEventCases, 2],
  ['PF-05 schema denial, exact cutoff and live/history coalescing', inboundBoundaryCases, 6],
  ['PF-05 namespace isolation with literal IDs', inboundNamespaceCases, 1],
  ['PF-05 MAX identity promotion and WhatsApp source binding', inboundProviderCases, 3],
  ['PF-06 roll back after a partial Media transaction', inboundMediaFault, 1],
  [
    'PF-03 and PF-05 account/workspace fences and restart with the same cutoff',
    inboundLifecycleCases,
    10,
  ],
  ['PF-04 own echo retains one local author and attachment job', inboundExistingCanonicalCases, 2],
  ['PF-06 restrained replay, descriptor provenance and maximum batch', inboundIntegrityCases, 5],
];

let fixture: InboundHttpFixture | undefined;
beforeAll(async () => {
  fixture = await openInboundHttpFixture();
}, 30_000);
afterAll(async () => {
  await fixture?.close();
}, 30_000);

it.each(cases)(
  '%s',
  async (caseName, scenario, expectedWitnesses) => {
    if (!fixture) throw new Error('Isolated AppModule fixture unavailable');
    const witnesses: string[] = [];
    try {
      await scenario(fixture, witnesses);
      expect(witnesses).toHaveLength(expectedWitnesses);
    } finally {
      process.stdout.write(JSON.stringify({ caseName, witnesses }) + '\n');
    }
  },
  110_000,
);
