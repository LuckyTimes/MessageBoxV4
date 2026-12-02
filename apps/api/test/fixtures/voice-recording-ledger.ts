import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';
import { writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { OutgoingCase } from './outgoing-native-case.js';
import { OutgoingNativeFixture } from './outgoing-native-fixture.js';
import { openAccessFixture } from './access.js';

/** Real HTTP/PG ledger with controlled metadata, no native audio. Shared bootstrap
 * reservations remain intact because they enforce actual fixture budgets. */
class VoiceLedgerFixture {
  fixture: OutgoingNativeFixture | undefined;
  private foreign: Readonly<Record<string, unknown>> = {};
  require(): OutgoingNativeFixture {
    if (!this.fixture) throw new Error('Voice ledger absent');
    return this.fixture;
  }
  private ids() {
    const fixture = this.require();
    return {
      tenants: fixture.access.trackedTenantIds,
      bootstraps: [...fixture.seed.hashes],
      loginBuckets: [
        ...new Set(
          fixture.client.events.flatMap((event) =>
            event.type === 'login-bucket' && event.digest ? [event.digest] : [],
          ),
        ),
      ],
    };
  }
  async open(): Promise<void> {
    const access = await openAccessFixture();
    const fixture = new OutgoingNativeFixture(access, {});
    this.fixture = fixture;
    this.foreign = await fixture.cleanup.snapshot(this.ids(), true);
    try {
      await fixture.initialize();
    } catch (error) {
      fixture.cleanup.record('voice-initialize:' + fixture.seed.phase, error);
      throw error;
    }
  }
  async close(): Promise<void> {
    if (!this.fixture) return;
    const fixture = this.fixture,
      errors: unknown[] = [];
    let cleanup: unknown;
    try {
      await fixture.client.close();
    } catch (error) {
      fixture.cleanup.record('voice-close', error);
      errors.push(error);
    }
    try {
      cleanup = await fixture.cleanup.remove(this.ids());
      await fixture.cleanup.assertForeign(this.foreign, this.ids());
    } catch (error) {
      fixture.cleanup.record('voice-close', error);
      errors.push(error);
    }
    try {
      await fixture.access.close();
    } catch (error) {
      fixture.cleanup.record('voice-close', error);
      errors.push(error);
    }
    const path = resolve(
      import.meta.dirname,
      '../../../../.cache/messagebox-v4/MB4-060/development-after-native-admission/ledger-cleanup-' +
        String(Date.now()) +
        '.json',
    );
    await writeFile(
      path,
      JSON.stringify(
        {
          scope: 'controlled-metadata real HTTP PostgreSQL; no native E2E',
          observations: fixture.observations,
          cleanup,
          foreignComparison: fixture.cleanup.foreignComparison,
          cleanupFailures: errors.length,
          childExits: fixture.client.exits,
          childEvents: fixture.client.events,
          diagnostics: fixture.cleanup.failures,
        },
        null,
        2,
      ),
      { flag: 'wx' },
    );
    if (errors.length) throw new AggregateError(errors, 'Voice ledger cleanup failed');
  }
}
export function voiceLedgerSuite(): () => OutgoingCase {
  const fixture = new VoiceLedgerFixture();
  let current: OutgoingCase | undefined,
    tainted = false;
  beforeAll(async () => {
    await fixture.open();
  }, 30000);
  beforeEach(async (context) => {
    if (tainted) throw new Error('Voice ledger suite tainted');
    current = new OutgoingCase(fixture.require(), context.task.name);
    await current.initialize();
  }, 30000);
  afterEach(async () => {
    try {
      await current?.close();
    } catch (error) {
      tainted = true;
      throw error;
    }
  }, 30000);
  afterAll(async () => {
    await fixture.close();
  }, 30000);
  return () => {
    if (!current) throw new Error('Voice ledger case absent');
    return current;
  };
}
