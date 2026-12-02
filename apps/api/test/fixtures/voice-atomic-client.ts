import { createHash, randomUUID } from 'node:crypto';
import { readFile, stat, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { z } from 'zod';
import { VoiceRecordingResponse, type AttachmentUploadControl } from '@app/contracts';
import type { OutgoingCase } from './outgoing-native-case.js';

export const syntheticVoiceInput = Buffer.from('MB4-060 finite synthetic controlled source v2');
const status = z.object({ mode: z.string(), calls: z.int(), paused: z.boolean() });
const rowSchema = z.object({
  id: z.uuid(),
  state: z.enum(['preparing', 'prepared', 'failed', 'cancelled']),
  inputSha256: z.string(),
  normalizedSha256: z.string().nullable(),
  inputBytes: z.coerce.number(),
  normalizedBytes: z.coerce.number().nullable(),
  durationMs: z.int().nullable(),
  uploadId: z.uuid().nullable(),
  uploadKey: z.uuid(),
  attempt: z.int(),
  contextHash: z.string(),
  authBindingHash: z.string(),
  provenance: z.array(z.object({ attempt: z.int(), state: z.string() }).loose()),
  uploadState: z.string().nullable(),
});
export function voiceRunRoot(): string {
  const run = process.env['MB4_VOICE_RUN'];
  if (!run || !/^[a-z0-9-]+$/u.test(run)) throw new Error('Voice fixture run identity required');
  return resolve(
    import.meta.dirname,
    '../../../../.cache/messagebox-v4/MB4-060/atomic-consumer-r3/runs',
    run,
    'storage',
  );
}
export function voiceControl(c: OutgoingCase, key: string): AttachmentUploadControl {
  return {
    key,
    kind: 'voice',
    session_id: c.request.session_id,
    dialog_generation: c.request.dialog_generation,
    assignment_version: c.request.expected_assignment_version,
  };
}
export function voiceUrl(c: OutgoingCase, action = ''): string {
  return (
    c.f.client.base +
    '/api/v1/subjects/' +
    c.request.subject_id +
    '/voice-recordings/' +
    c.request.account_id +
    '/' +
    c.request.conversation_id +
    action
  );
}
export function prepareVoice(
  c: OutgoingCase,
  key: string,
  bytes: Uint8Array = syntheticVoiceInput,
  overrideHeaders: Readonly<Record<string, string>> = {},
): Promise<Response> {
  const boundary = 'mb4-060-' + randomUUID();
  const body = Buffer.concat([
    Buffer.from(
      '--' +
        boundary +
        '\r\nContent-Disposition: form-data; name="control"\r\n\r\n' +
        JSON.stringify(voiceControl(c, key)) +
        '\r\n--' +
        boundary +
        '\r\nContent-Disposition: form-data; name="file"; filename="synthetic.webm"\r\nContent-Type: audio/webm\r\n\r\n',
    ),
    bytes,
    Buffer.from('\r\n--' + boundary + '--\r\n'),
  ]);
  return c.track(
    fetch(voiceUrl(c), {
      method: 'POST',
      headers: {
        ...c.f.client.headers(c.actor),
        'content-type': 'multipart/form-data; boundary=' + boundary,
        ...overrideHeaders,
      },
      body,
      signal: AbortSignal.timeout(20000),
    }),
  );
}
export function voiceAction(
  c: OutgoingCase,
  key: string,
  action: '/cancel' | '/payload' | '/unbound' | '/recover',
  admin = false,
): Promise<Response> {
  return c.track(
    fetch(voiceUrl(c, action), {
      method: 'POST',
      headers: c.f.client.headers(admin ? c.f.principals.admin : c.actor),
      body: JSON.stringify({
        key,
        session_id: c.request.session_id,
        dialog_generation: c.request.dialog_generation,
        assignment_version: c.request.expected_assignment_version,
      }),
      signal: AbortSignal.timeout(20000),
    }),
  );
}
export async function prepared(response: Response): Promise<VoiceRecordingResponse> {
  if (response.status !== 200) {
    const safe: unknown = await response.json();
    throw new Error(
      'Voice HTTP preparation denied ' +
        String(response.status) +
        ' ' +
        z.object({ error: z.object({ code: z.string() }) }).parse(safe).error.code,
    );
  }
  return VoiceRecordingResponse.parse(await response.json());
}
export async function mode(c: OutgoingCase, value: string): Promise<void> {
  const response = await fetch(c.f.client.base + '/__mb4-060/mode', {
    method: 'POST',
    body: JSON.stringify({ mode: value }),
    signal: AbortSignal.timeout(4000),
  });
  if (response.status !== 200) throw new Error('Own controlled mode failed');
}
export async function voiceState(c: OutgoingCase): Promise<z.infer<typeof status>> {
  return status.parse(
    await (
      await fetch(c.f.client.base + '/__mb4-060/state', { signal: AbortSignal.timeout(4000) })
    ).json(),
  );
}
export async function voiceRow(
  c: OutgoingCase,
  key: string,
): Promise<z.infer<typeof rowSchema> | null> {
  const result = await c.f.access.database.admin.query(
    'SELECT v.id,v.state,v.input_sha256 AS "inputSha256",v.normalized_sha256 AS "normalizedSha256",v.input_bytes AS "inputBytes",' +
      'v.normalized_bytes AS "normalizedBytes",v.duration_ms AS "durationMs",v.upload_id AS "uploadId",v.upload_key AS "uploadKey",' +
      'v.attempt,v.context_hash AS "contextHash",v.auth_binding_hash AS "authBindingHash",v.provenance,u.state AS "uploadState" ' +
      'FROM media.voice_preparations v LEFT JOIN media.attachment_uploads u ON u.tenant_id=v.tenant_id AND u.id=v.upload_id ' +
      'WHERE v.tenant_id=$1 AND v.uploader_id=$2 AND v.key=$3',
    [c.actor.tenantId, c.actor.actorId, key],
  );
  return result.rows.length === 0 ? null : rowSchema.parse(result.rows[0]);
}
async function privatePath(c: OutgoingCase, key: string): Promise<string | null> {
  const result = await c.f.access.database.admin.query(
    'SELECT u.storage_key AS key FROM media.attachment_uploads u JOIN media.voice_preparations v ' +
      'ON v.tenant_id=u.tenant_id AND v.upload_id=u.id WHERE v.tenant_id=$1 AND v.uploader_id=$2 AND v.key=$3',
    [c.actor.tenantId, c.actor.actorId, key],
  );
  if (!result.rows.length) return null;
  const value = z.object({ key: z.string() }).parse(result.rows[0]).key;
  return join(voiceRunRoot(), c.actor.tenantId, createHash('sha256').update(value).digest('hex'));
}
export async function voiceFile(
  c: OutgoingCase,
  key: string,
): Promise<Readonly<{ exists: boolean; private?: boolean; sha256: string | null }>> {
  const path = await privatePath(c, key);
  if (!path) return { exists: false, sha256: null };
  try {
    const info = await stat(path);
    const bytes = await readFile(path);
    return {
      exists: info.isFile(),
      private: (info.mode & 0o077) === 0,
      sha256: createHash('sha256').update(bytes).digest('hex'),
    };
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'ENOENT')
      return { exists: false, sha256: null };
    throw error;
  }
}
export async function sentinel(): Promise<string> {
  const path = join(voiceRunRoot(), 'unrelated-task-owned-sentinel');
  await writeFile(path, 'MB4-060 own unrelated sentinel', { mode: 0o600 });
  return createHash('sha256')
    .update(await readFile(path))
    .digest('hex');
}
export async function sentinelHash(): Promise<string> {
  return createHash('sha256')
    .update(await readFile(join(voiceRunRoot(), 'unrelated-task-owned-sentinel')))
    .digest('hex');
}

export async function corruptVoiceFile(c: OutgoingCase, key: string): Promise<void> {
  const path = await privatePath(c, key);
  if (!path) throw new Error('Missing controlled file');
  await writeFile(path, 'OggS controlled corruption', { mode: 0o600 });
}
