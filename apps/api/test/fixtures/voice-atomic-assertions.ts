import type { VoiceRecordingResponse } from '@app/contracts';
import { randomUUID } from 'node:crypto';
import { expect } from 'vitest';
import { z } from 'zod';
import { prepared, prepareVoice } from './voice-atomic-client.js';
import type { OutgoingCase } from './outgoing-native-case.js';
export async function prepare(
  c: OutgoingCase,
): Promise<Readonly<{ key: string; voice: VoiceRecordingResponse; uploadId: string }>> {
  const key = randomUUID();
  const voice = await prepared(await prepareVoice(c, key));
  if (!voice.upload_id) throw new Error('No prepared upload');
  c.command = { ...c.request, text: null, attachment_ids: [voice.upload_id] };
  return { key, voice, uploadId: voice.upload_id };
}
const associationSchema = z.object({
  messageId: z.uuid().nullable(),
  descriptor: z.uuid().nullable(),
  state: z.string(),
  uploadId: z.uuid(),
  sha256: z.string(),
  descriptorKind: z.string().nullable(),
  actualIds: z.array(z.uuid()).nullable(),
  count: z.string(),
});
export async function association(
  c: OutgoingCase,
  id: string,
): Promise<z.infer<typeof associationSchema>> {
  const result = await c.f.access.database.admin.query(
    'SELECT u.id AS "uploadId",u.message_id AS "messageId",u.attachment_id AS descriptor,u.state,u.sha256,' +
      'a.kind AS "descriptorKind",m.attachment_ids AS "actualIds",' +
      "CASE WHEN u.association_key IS NULL THEN '0' ELSE '1' END AS count " +
      'FROM media.attachment_uploads u LEFT JOIN media.attachments a ON a.tenant_id=u.tenant_id AND a.id=u.attachment_id ' +
      'LEFT JOIN messaging.messages m ON m.tenant_id=u.tenant_id AND m.id=u.message_id WHERE u.tenant_id=$1 AND u.id=$2',
    [c.actor.tenantId, id],
  );
  return associationSchema.parse(result.rows[0]);
}
export async function assertBound(
  c: OutgoingCase,
  id: string,
  messageId: string,
): Promise<z.infer<typeof associationSchema>> {
  const row = await association(c, id);
  expect(row).toMatchObject({
    uploadId: id,
    messageId,
    state: 'uploaded',
    descriptorKind: 'voice',
    count: '1',
  });
  expect(row.descriptor).not.toBe(id);
  expect(row.actualIds).toEqual([row.descriptor]);
  expect((await c.stored()).attachments).toEqual([row.descriptor]);
  c.f.observations.push({
    caseId: c.caseId + ':actual-descriptor-' + String(row.descriptor),
    responseStatus: 202,
  });
  return row;
}
