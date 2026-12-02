import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import type { OutgoingNativeFixture } from './outgoing-native-fixture.js';
import type { MessageBoxOutgoingCommandRequest } from '@app/contracts';
export async function prepareWorkerVoice(outgoing: OutgoingNativeFixture): Promise<
  Readonly<{
    command: MessageBoxOutgoingCommandRequest;
    messageId: string;
    sha256: string;
    bytes: number;
  }>
> {
  const actor = outgoing.principals.sender;
  const command = await outgoing.command(actor, 1);
  const { bytes, boundary } = voiceMultipart(command);
  const url =
    outgoing.client.base +
    '/api/v1/subjects/' +
    command.subject_id +
    '/voice-recordings/' +
    command.account_id +
    '/' +
    command.conversation_id;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      ...outgoing.client.headers(actor),
      'content-type': 'multipart/form-data; boundary=' + boundary,
    },
    body: bytes,
    signal: AbortSignal.timeout(20000),
  });
  const prepared = z
    .object({ upload_id: z.uuid(), normalized_sha256: z.string(), bytes: z.number() })
    .parse(await response.json());
  if (!response.ok) throw new Error('Actual voice preparation HTTP denied');
  const staged = { ...command, attachment_ids: [prepared.upload_id], text: null };
  const accepted = await fetch(outgoing.client.base + '/api/v1/messages', {
    method: 'POST',
    headers: outgoing.client.headers(actor),
    body: JSON.stringify(staged),
    signal: AbortSignal.timeout(20000),
  });
  const message = z.object({ message_id: z.uuid() }).parse(await accepted.json());
  if (accepted.status !== 202) throw new Error('Actual voice enqueue denied');

  return {
    command: staged,
    messageId: message.message_id,
    sha256: prepared.normalized_sha256,
    bytes: prepared.bytes,
  };
}

function voiceMultipart(command: MessageBoxOutgoingCommandRequest) {
  const control = {
    key: randomUUID(),
    kind: 'voice',
    session_id: command.session_id,
    dialog_generation: command.dialog_generation,
    assignment_version: command.expected_assignment_version,
  };
  const boundary = 'worker-047-' + randomUUID();
  const bytes = Buffer.concat([
    Buffer.from(
      '--' +
        boundary +
        '\r\nContent-Disposition: form-data; name="control"\r\n\r\n' +
        JSON.stringify(control) +
        '\r\n--' +
        boundary +
        '\r\nContent-Disposition: form-data; name="file"; filename="worker.webm"\r\nContent-Type: audio/webm\r\n\r\n',
    ),
    Buffer.from('worker-047 controlled normalization input'),
    Buffer.from('\r\n--' + boundary + '--\r\n'),
  ]);

  return { bytes, boundary };
}
