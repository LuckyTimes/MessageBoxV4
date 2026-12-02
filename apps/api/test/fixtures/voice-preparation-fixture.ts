import { voiceRunRoot } from './voice-preparation-client.js';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';
import { writeFile, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { OutgoingCase } from './outgoing-native-case.js';
import { OutgoingNativeFixture } from './outgoing-native-fixture.js';
import { openAccessFixture } from './access.js';

/** Real HTTP/PG ledger with controlled metadata, no native audio. Shared bootstrap
 * reservations remain intact because they enforce actual fixture budgets. */
class VoicePreparationFixture {
  fixture: OutgoingNativeFixture | undefined;
  private foreign: Readonly<Record<string, unknown>> = {};
  private voiceForeign: unknown;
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
    this.voiceForeign = (
      await fixture.access.database.admin.query(
        "SELECT count(*)::text AS count,md5(coalesce(string_agg(md5(row_to_json(v)::text),'' ORDER BY id),'')) AS digest FROM media.voice_preparations v",
      )
    ).rows;
    try {
      await fixture.initialize();
    } catch (error) {
      fixture.cleanup.record('voice-initialize:' + fixture.seed.phase, error);
      throw error;
    }
  }
  private async cleanupRows(): Promise<unknown> {
    const fixture = this.require();
    await fixture.access.database.admin.query(
      'DELETE FROM media.voice_preparations WHERE tenant_id=ANY($1::uuid[])',
      [this.ids().tenants],
    );
    const cleanup = await fixture.cleanup.remove(this.ids());
    await fixture.cleanup.assertForeign(this.foreign, this.ids());
    const after = (
      await fixture.access.database.admin.query(
        "SELECT count(*)::text AS count,md5(coalesce(string_agg(md5(row_to_json(v)::text),'' ORDER BY id),'')) AS digest FROM media.voice_preparations v",
      )
    ).rows;
    if (JSON.stringify(after) !== JSON.stringify(this.voiceForeign))
      throw new Error('Foreign voice rows changed');

    return cleanup;
  }
  private async writeEvidence(
    fixture: OutgoingNativeFixture,
    cleanup: unknown,
    errors: readonly unknown[],
  ): Promise<void> {
    const path = resolve(
      import.meta.dirname,
      '../../../../.cache/messagebox-v4/MB4-060/development-r2/ledger-cleanup-' +
        String(Date.now()) +
        '.json',
    );
    await writeFile(
      path,
      JSON.stringify(
        {
          scope:
            'actual060 preparation HTTP PG and private storage; controlled normalizer; no native E2E',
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
      cleanup = await this.cleanupRows();
      await rm(voiceRunRoot(), { recursive: true, force: true });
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
    await this.writeEvidence(fixture, cleanup, errors);
    if (errors.length) throw new AggregateError(errors, 'Voice ledger cleanup failed');
  }
}
export function voicePreparationSuite(): () => OutgoingCase {
  const fixture = new VoicePreparationFixture();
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
