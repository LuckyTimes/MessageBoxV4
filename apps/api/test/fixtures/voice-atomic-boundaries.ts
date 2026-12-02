import { expect, it } from 'vitest';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import type { OutgoingCaseGetter } from './outgoing-native-case.js';
import { prepare, association, assertBound } from './voice-atomic-assertions.js';
import { voiceFile } from './voice-atomic-client.js';

export function registerVoiceAtomicBoundaries(current: OutgoingCaseGetter): void {
  registerHistorical(current);
  registerCurrent(current);
  registerPrivateFacts(current);
  registerCredentials(current);
}
function registerHistorical(current: OutgoingCaseGetter): void {
  it('060-R321 historical replay after transfer retains original descriptor without active session', async () => {
    const c = current();
    await c.groups(c.actor.groupIds);
    const v = await prepare(c),
      first = await c.accepted(await c.send());
    await c.added();
    expect(
      (await c.f.transfer(c.actor, c.request, z.uuid().parse(c.actor.groupIds[1]))).status,
    ).toBe(200);
    await c.baseline();
    expect(await c.accepted(await c.send())).toEqual(first);
    await c.unchanged();
    await assertBound(c, v.uploadId, first.message_id);
  });
  it('060-R322 revoked current group denies accepted replay and leaves stored association untouched', async () => {
    const c = current(),
      v = await prepare(c),
      first = await c.accepted(await c.send());
    await c.added();
    await c.baseline();
    await c.groups([]);
    await c.denied(await c.send(), 404);
    await c.unchanged();
    await assertBound(c, v.uploadId, first.message_id);
  });
  it('060-R323 current cutoff denies old accepted replay without another effect', async () => {
    const c = current(),
      v = await prepare(c);
    await c.accepted(await c.send());
    await c.added();
    await c.baseline();
    const prior = await c.f.state.admin.query(
      'SELECT accept_messages_after::text AS cutoff FROM connections.accounts WHERE tenant_id=$1 AND id=$2',
      [c.actor.tenantId, c.request.account_id],
    );
    const cutoff = z.object({ cutoff: z.string() }).parse(prior.rows[0]).cutoff;
    c.restores.push(() => c.f.state.cutoff(c.actor.tenantId, c.request.account_id, cutoff));
    await c.f.state.cutoff(c.actor.tenantId, c.request.account_id, '2099-01-01T00:00:00Z');
    await c.denied(await c.send(), 404);
    await c.unchanged();
    expect((await association(c, v.uploadId)).count).toBe('1');
  });
}
function registerCurrent(current: OutgoingCaseGetter): void {
  it('060-R324 changed responsibility cannot resurrect original preparation for a new send', async () => {
    const c = current(),
      v = await prepare(c);
    expect((await c.f.session(c.actor, c.request.subject_id, 'close')).status).toBe(200);
    await c.start(c.request.subject_id);
    await c.refresh();
    await c.baseline();
    await c.denied(await c.send(), 409);
    await c.unchanged();
    expect((await association(c, v.uploadId)).count).toBe('0');
  });
  it('060-R325 foreign tenant upload is unavailable even under its own valid active send session', async () => {
    const c = current(),
      v = await prepare(c);
    await c.initialize(c.f.principals.foreign);
    c.command = { ...c.request, text: null, attachment_ids: [v.uploadId] };
    await c.denied(await c.send(), 503);
    await c.unchanged();
  });
  it('060-R326 substituted responsibility session fails current040fence before consumer', async () => {
    const c = current(),
      v = await prepare(c);
    const original = c.actor;
    // Same-cookie stale responsibility substitution is checked through current session fences.
    c.command = { ...c.request, session_id: randomUUID() };
    await c.denied(await c.send(), 409);
    await c.unchanged();
    expect(await voiceFile(c, v.key)).toMatchObject({ exists: true });
    expect(c.actor).toBe(original);
  });
}
function registerPrivateFacts(current: OutgoingCaseGetter): void {
  it('060-R327 changed durable normalized metadata denies before any bind', async () => {
    const c = current(),
      v = await prepare(c);
    await c.f.access.database.admin.query(
      'UPDATE media.voice_preparations SET normalized_sha256=$3 WHERE tenant_id=$1 AND upload_id=$2',
      [c.actor.tenantId, v.uploadId, '0'.repeat(64)],
    );
    await c.denied(await c.send(), 503);
    await c.unchanged();
    expect((await association(c, v.uploadId)).count).toBe('0');
  });
  it('060-R328 substituted actual descriptor binding denies already accepted replay', async () => {
    const c = current(),
      v = await prepare(c);
    await c.accepted(await c.send());
    await c.added();
    await c.baseline();
    await c.f.access.database.admin.query(
      "UPDATE media.attachments SET kind='document' WHERE tenant_id=$1 AND id=(SELECT attachment_id FROM media.attachment_uploads WHERE tenant_id=$1 AND id=$2)",
      [c.actor.tenantId, v.uploadId],
    );
    await c.denied(await c.send(), 503);
    await c.unchanged();
    expect(await voiceFile(c, v.key)).toMatchObject({ exists: true });
  });
}

function registerCredentials(current: OutgoingCaseGetter): void {
  it('060-R329 initial preparation rejects changed full-cookie binding under the same valid principal', async () => {
    const c = current(),
      v = await prepare(c);
    await c.denied(
      await c.track(
        c.f.client.raw('messages', JSON.stringify(c.request), {
          ...c.f.client.headers(c.actor),
          cookie: c.actor.cookie + '; mb4060_probe=1',
        }),
      ),
      409,
    );
    await c.unchanged();
    expect((await association(c, v.uploadId)).count).toBe('0');
  });
  it('060-R330 accepted replay uses fresh authority and does not demand original preparation cookie hash', async () => {
    const c = current(),
      v = await prepare(c),
      first = await c.accepted(await c.send());
    await c.added();
    await c.baseline();
    expect(
      await c.accepted(
        await c.track(
          c.f.client.raw('messages', JSON.stringify(c.request), {
            ...c.f.client.headers(c.actor),
            cookie: c.actor.cookie + '; mb4060_probe=1',
          }),
        ),
      ),
    ).toEqual(first);
    await c.unchanged();
    await assertBound(c, v.uploadId, first.message_id);
  });
  it('060-R331 mutated duration cannot replace immutable recorded preparation facts during replay', async () => {
    const c = current(),
      v = await prepare(c);
    await c.accepted(await c.send());
    await c.added();
    await c.baseline();
    await c.f.access.database.admin.query(
      'UPDATE media.voice_preparations SET duration_ms=duration_ms+1 WHERE tenant_id=$1 AND upload_id=$2',
      [c.actor.tenantId, v.uploadId],
    );
    await c.denied(await c.send(), 503);
    await c.unchanged();
  });
}
