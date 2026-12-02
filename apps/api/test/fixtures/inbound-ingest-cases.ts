import { inboundAckFence } from './inbound-ingest-ack-fence.js';
import { inboundNamespaceCases } from './inbound-ingest-namespaces.js';
import { inboundExistingCanonicalCases } from './inbound-ingest-existing-canonical.js';
import { inboundStoryCases } from './inbound-ingest-story-cases.js';
import { inboundLifecycleCases } from './inbound-ingest-lifecycle.js';
import { inboundMediaFault } from './inbound-ingest-media-fault.js';
import { inboundIntegrityCases } from './inbound-ingest-integrity.js';
import { inboundLockOrderCases } from './inbound-ingest-lock-orders.js';
import { inboundInitialCases } from './inbound-ingest-basic.js';
import { inboundProviderCases } from './inbound-ingest-provider-cases.js';
import { inboundEventCases } from './inbound-ingest-events.js';
import { inboundRaceCases } from './inbound-ingest-races.js';
import { inboundBoundaryCases } from './inbound-ingest-boundaries.js';
import { inboundFaultCases } from './inbound-ingest-faults.js';
import { openInboundHttpFixture } from './inbound-ingest-http.js';
export async function runInboundIngestCases(): Promise<string[]> {
  const f = await openInboundHttpFixture(),
    results: string[] = [];
  const push = results.push.bind(results);
  results.push = (...items: string[]) => {
    process.stdout.write(JSON.stringify({ passed: items }) + '\n');
    return push(...items);
  };
  try {
    await inboundInitialCases(f, results);
    f.state.beforeAck = null;
    await inboundBoundaryCases(f, results);
    await inboundEventCases(f, results);
    await inboundStoryCases(f, results);
    await inboundProviderCases(f, results);
    await inboundExistingCanonicalCases(f, results);
    await inboundNamespaceCases(f, results);
    await inboundRaceCases(f, results);
    await inboundIntegrityCases(f, results);
    await inboundAckFence(f, results);
    await inboundLockOrderCases(f, results);
    await inboundLifecycleCases(f, results);
    await inboundMediaFault(f, results);
    await inboundFaultCases(f, results);
    return results;
  } finally {
    await f.close();
  }
}
