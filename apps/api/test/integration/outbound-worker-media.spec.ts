import { beforeAll, afterAll, expect, it } from 'vitest';
import { WorkerFixture } from '../fixtures/outbound-worker-fixture.js';
let fixture: WorkerFixture;
beforeAll(async () => {
  fixture = await WorkerFixture.open();
});
afterAll(async () => {
  await fixture.close();
});
it('MEDIA-001 actual060 preparation and040 atomic association feed genuine private bytes to047/044 backend', async () => {
  const prepared = await fixture.voiceJob();
  const before = await fixture.snapshot(prepared.job);
  expect(await fixture.execute(prepared.job)).toEqual({ ok: true, result: 'settled' });
  expect((await fixture.snapshot(prepared.job)).status).toBe('accepted');
  expect(fixture.transport.mediaSends.at(-1)).toEqual({
    bytes: prepared.bytes,
    sha256: prepared.sha256,
  });
  expect((await fixture.snapshot(prepared.job)).author).toEqual(before.author);
}, 40000);
it('MEDIA-002 uploader or attachment-generation mismatch cannot initiate or borrow another byte binding', async () => {
  const prepared = await fixture.voiceJob();
  const sends = fixture.transport.sends.length;
  await fixture.outgoing.state.admin.query(
    'UPDATE media.attachment_uploads SET generation=generation+1 WHERE tenant_id=$1 AND message_id=$2',
    [prepared.job.seed.tenantId, prepared.job.seed.messageId],
  );
  expect((await fixture.execute(prepared.job)).ok).toBe(false);
  expect(fixture.transport.sends.length).toBe(sends);
}, 40000);

it('MEDIA-003 another uploader binding cannot lend bytes to the original outgoing actor', async () => {
  const prepared = await fixture.voiceJob();
  const sends = fixture.transport.sends.length;
  await fixture.outgoing.state.admin.query(
    'UPDATE media.attachment_uploads SET uploader_id=$3 WHERE tenant_id=$1 AND message_id=$2',
    [
      prepared.job.seed.tenantId,
      prepared.job.seed.messageId,
      fixture.outgoing.principals.admin.actorId,
    ],
  );
  expect((await fixture.execute(prepared.job)).ok).toBe(false);
  expect(fixture.transport.sends.length).toBe(sends);
}, 40000);
it('MEDIA-004 committed descriptor must retain the exact original account/message resource binding', async () => {
  const prepared = await fixture.voiceJob();
  const sends = fixture.transport.sends.length;
  await fixture.outgoing.state.admin.query(
    'UPDATE media.attachments SET account_id=$3 WHERE tenant_id=$1 AND message_id=$2',
    [
      prepared.job.seed.tenantId,
      prepared.job.seed.messageId,
      fixture.outgoing.principals.sender.accountIds[0],
    ],
  );
  expect((await fixture.execute(prepared.job)).ok).toBe(false);
  expect(fixture.transport.sends.length).toBe(sends);
}, 40000);
