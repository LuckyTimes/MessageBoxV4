import { prepareWorkerVoice } from './outbound-worker-voice.fixture.js';
import { ControlledWorkerTransport } from './outbound-worker-transport.fixture.js';
import { createHash, randomUUID } from 'node:crypto';
import { readFile, readdir, writeFile, rm } from 'node:fs/promises';
import { z } from 'zod';
import type { MessageBoxOutgoingCommandRequest } from '@app/contracts';
import type { OutboundWorkerSeed } from '../../src/modules/messaging/application/outbound-worker.repository.js';
import {
  openOutgoingNativeFixture,
  type OutgoingNativeFixture,
} from './outgoing-native-fixture.js';

const root = new URL('../../../../', import.meta.url);
export const workerOutput = new URL(
  '.cache/messagebox-v4/MB4-040/document-capability-adoption-20261117/',
  root,
);
async function pins(): Promise<Readonly<Record<string, string>>> {
  const result: Record<string, string> = {};
  for (const base of [
    'apps/api/src',
    'apps/api/dist',
    'apps/api/test/fixtures',
    'packages/contracts/dist',
  ])
    for (const entry of await readdir(new URL(base + '/', root), { recursive: true }))
      if (/\.(?:ts|js|mjs)$/u.test(entry))
        result[base + '/' + entry] = createHash('sha256')
          .update(await readFile(new URL(base + '/' + entry, root)))
          .digest('hex');
  return result;
}
export interface WorkerJob {
  readonly seed: OutboundWorkerSeed;
  readonly command: MessageBoxOutgoingCommandRequest;
}
export class WorkerFixture {
  readonly transport = new ControlledWorkerTransport();
  private readonly snapshots: Readonly<Record<string, unknown>>[] = [];
  private constructor(readonly outgoing: OutgoingNativeFixture) {}
  static async open(): Promise<WorkerFixture> {
    process.env['MB4_OUTGOING_RUN_ID'] = randomUUID();
    const outgoing = await openOutgoingNativeFixture(
      new URL('./capability-adoption-child.mjs', import.meta.url),
      pins,
      workerOutput,
    );
    const fixture = new WorkerFixture(outgoing);
    await fixture.transport.start();
    await fixture.configure();
    await writeFile(
      new URL('owned-' + randomUUID() + '.json', workerOutput),
      JSON.stringify(
        {
          tenants: outgoing.access.trackedTenantIds,
          actorIds: Object.values(outgoing.principals).map((actor) => actor.actorId),
        },
        null,
        2,
      ),
    );
    await outgoing.state.admin.query(
      `UPDATE connections.accounts SET native_binding=jsonb_build_object(
      'connectorId','worker-047-connector','companyId','worker-047-company','nativeAccountId',id::text,
      'credentialRef','worker-047-ref','profile','v3:c5148946340d06c9549ea3a539daab723c88fad5:'||provider)
      WHERE tenant_id=ANY($1::uuid[])`,
      [outgoing.access.trackedTenantIds],
    );
    return fixture;
  }
  async configure(fault?: string): Promise<void> {
    const response = await fetch(this.outgoing.client.base + '/__worker/config', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ origin: this.transport.url, fault }),
    });
    if (!response.ok) throw new Error('Worker fixture configure failed');
  }
  async job(actor = this.outgoing.principals.sender, index = 0): Promise<WorkerJob> {
    const command = await this.outgoing.command(actor, index);
    const accepted = await this.outgoing.accept(actor, command);
    return this.committed(command, accepted.message_id, actor);
  }
  async committed(
    command: MessageBoxOutgoingCommandRequest,
    messageId: string,
    actor: import('./user-group-policy.js').PolicyScenario,
  ): Promise<WorkerJob> {
    const result = await this.outgoing.state.admin.query(
      `SELECT id AS "outboxId",
      current_attempt_id AS "attemptId",original_session_reference AS reference
      FROM messaging.outgoing_outbox WHERE tenant_id=$1 AND message_id=$2`,
      [actor.tenantId, messageId],
    );
    const row = z
      .object({ outboxId: z.uuid(), attemptId: z.uuid(), reference: z.string() })
      .parse(result.rows[0]);
    return {
      command,
      seed: {
        ...row,
        tenantId: actor.tenantId,
        actorId: actor.actorId,
        subjectId: command.subject_id,
        accountId: command.account_id,
        messageId: messageId,
        accountIds: [],
      },
    };
  }
  async voiceJob(): Promise<Readonly<{ job: WorkerJob; sha256: string; bytes: number }>> {
    const prepared = await prepareWorkerVoice(this.outgoing);
    return {
      job: await this.committed(
        prepared.command,
        prepared.messageId,
        this.outgoing.principals.sender,
      ),
      sha256: prepared.sha256,
      bytes: prepared.bytes,
    };
  }
  async execute(
    job: WorkerJob,
  ): Promise<Readonly<{ ok: boolean; result?: string; code?: string; locations?: string[] }>> {
    const response = await fetch(this.outgoing.client.base + '/__worker/execute', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(job.seed),
      signal: AbortSignal.timeout(12000),
    });
    return z
      .object({
        ok: z.boolean(),
        result: z.string().optional(),
        code: z.string().optional(),
        locations: z.array(z.string()).optional(),
      })
      .parse(await response.json());
  }
  async snapshot(job: WorkerJob): Promise<
    Readonly<{
      status: string;
      key: string;
      revision: string;
      claim: string;
      initiations: string;
      dispatch: unknown;
      author: unknown;
      session: string;
      messageStatus: string;
    }>
  > {
    const result = await this.outgoing.state.admin.query(
      `SELECT a.status,a.provider_key AS key,
      a.revision::text AS revision,o.claim_revision::text AS claim,o.initiation_count::text AS initiations,
      o.prepared_dispatch AS dispatch,m.author,m.session_id AS session,m.status AS "messageStatus"
      FROM messaging.outgoing_outbox o JOIN messaging.send_attempts a ON a.id=o.current_attempt_id
      AND a.tenant_id=o.tenant_id JOIN messaging.messages m ON m.tenant_id=o.tenant_id AND m.id=o.message_id
      WHERE o.tenant_id=$1 AND o.id=$2`,
      [job.seed.tenantId, job.seed.outboxId],
    );
    const snapshot = z
      .object({
        status: z.string(),
        key: z.uuid(),
        revision: z.string(),
        claim: z.string(),
        initiations: z.string(),
        dispatch: z.unknown(),
        author: z.unknown(),
        session: z.uuid(),
        messageStatus: z.string(),
      })
      .parse(result.rows[0]);
    this.snapshots.push({
      tenantId: job.seed.tenantId,
      outboxId: job.seed.outboxId,
      messageId: job.seed.messageId,
      ...snapshot,
      dispatch: snapshotRecord.parse(snapshot.dispatch),
    });
    return snapshot;
  }
  async expire(job: WorkerJob): Promise<void> {
    await this.outgoing.state.admin.query(
      `UPDATE messaging.outgoing_outbox SET
      claimed_at=clock_timestamp()-interval '2 seconds',lease_expires_at=clock_timestamp()-interval '1 second',
      next_run_at=clock_timestamp()-interval '1 second' WHERE tenant_id=$1 AND id=$2`,
      [job.seed.tenantId, job.seed.outboxId],
    );
  }
  async restart(crashed = false): Promise<void> {
    if (crashed) await this.outgoing.client.recoverExpectedCrash();
    await this.outgoing.restart();
    await this.configure();
  }
  async close(): Promise<void> {
    await writeFile(
      new URL('transport-' + randomUUID() + '.json', workerOutput),
      JSON.stringify(
        {
          snapshots: this.snapshots,
          sends: this.transport.sends,
          lookups: this.transport.lookups,
          nativeEffects: this.transport.native.size,
          actualDI: true,
          actualOriginAdmission: true,
          controlledProviderOnly: true,
        },
        null,
        2,
      ) + '\n',
      { flag: 'wx' },
    );
    await this.transport.close();
    const tenants = this.outgoing.access.trackedTenantIds;
    await this.outgoing.state.admin.query(
      'DELETE FROM messaging.delivery_observations WHERE tenant_id=ANY($1::uuid[])',
      [tenants],
    );
    await this.outgoing.state.admin.query(
      'DELETE FROM media.voice_preparations WHERE tenant_id=ANY($1::uuid[])',
      [tenants],
    );
    await this.outgoing.state.admin.query(
      'DELETE FROM media.attachment_uploads WHERE tenant_id=ANY($1::uuid[])',
      [tenants],
    );
    for (const tenant of tenants)
      await rm(new URL('media-storage/' + z.uuid().parse(tenant) + '/', workerOutput), {
        recursive: true,
        force: true,
      });
    await this.outgoing.close();
  }
}

const snapshotRecord = z
  .object({
    nativeTargetFingerprint: z.string(),
    payloadFingerprint: z.string(),
    dispatchAdmissionId: z.uuid(),
  })
  .nullable();
