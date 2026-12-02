import type { PolicyScenario } from './user-group-policy.js';
import { randomUUID, createHash } from 'node:crypto';
import { expect } from 'vitest';
import { z } from 'zod';
import {
  AttachmentUploadResponse,
  MessageBoxOutgoingCommandResponse,
  type MessageBoxOutgoingCommandRequest,
} from '@app/contracts';
import type { WorkerFixture } from './document-worker-fixture.js';
export const documentBytes = Buffer.from('%PDF-1.7\nMB4-058 private document / + exact bytes\n');
export class DocumentClient {
  constructor(readonly fixture: WorkerFixture) {}
  async upload(
    command: MessageBoxOutgoingCommandRequest,
    content = documentBytes,
    mime = 'application/pdf',
    actor = this.fixture.outgoing.principals.sender,
  ): Promise<Response> {
    const boundary = 'mb4-058-' + randomUUID();
    const control = {
      key: randomUUID(),
      kind: 'document',
      session_id: command.session_id,
      dialog_generation: command.dialog_generation,
      assignment_version: command.expected_assignment_version,
    };
    return fetch(
      this.fixture.outgoing.client.base + '/api/v1/subjects/' + command.subject_id + '/attachments',
      {
        method: 'POST',
        headers: {
          ...this.fixture.outgoing.client.headers(actor),
          'content-type': 'multipart/form-data; boundary=' + boundary,
        },
        body: Buffer.concat([
          Buffer.from(
            '--' +
              boundary +
              '\r\nContent-Disposition: form-data; name="control"\r\n\r\n' +
              JSON.stringify(control) +
              '\r\n--' +
              boundary +
              '\r\nContent-Disposition: form-data; name="file"; filename="document.pdf"\r\nContent-Type: ' +
              mime +
              '\r\n\r\n',
          ),
          content,
          Buffer.from('\r\n--' + boundary + '--\r\n'),
        ]),
        signal: AbortSignal.timeout(20000),
      },
    );
  }
  async prepared(): Promise<
    Readonly<{ command: MessageBoxOutgoingCommandRequest; row: AttachmentUploadResponse }>
  > {
    const actor = this.fixture.outgoing.principals.sender;
    const command = await this.fixture.outgoing.command(actor, 1);
    const response = await this.upload(command);
    expect(response.status).toBe(200);
    const row = AttachmentUploadResponse.parse(await response.json());
    expect(row.sha256).toBe(createHash('sha256').update(documentBytes).digest('hex'));
    return { command: { ...command, attachment_ids: [row.id], text: null }, row };
  }
  async mode(value: string): Promise<void> {
    const response = await fetch(this.fixture.outgoing.client.base + '/__mb4-060/mode', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mode: value }),
    });
    expect(response.status).toBe(200);
  }
  async binding(
    id: string,
  ): Promise<
    Readonly<{
      message_id: string | null;
      attachment_id: string | null;
      state: string;
      sha256: string;
    }>
  > {
    const result = await this.fixture.outgoing.state.admin.query(
      'SELECT message_id,attachment_id,state,sha256 FROM media.attachment_uploads WHERE id=$1',
      [id],
    );
    return z
      .object({
        message_id: z.uuid().nullable(),
        attachment_id: z.uuid().nullable(),
        state: z.string(),
        sha256: z.string(),
      })
      .parse(result.rows[0]);
  }
  async send(actor: PolicyScenario, command: MessageBoxOutgoingCommandRequest): Promise<Response> {
    return fetch(this.fixture.outgoing.client.base + '/api/v1/messages', {
      method: 'POST',
      headers: this.fixture.outgoing.client.headers(actor),
      body: JSON.stringify(command),
      signal: AbortSignal.timeout(20000),
    });
  }
  async accept(
    actor: PolicyScenario,
    command: MessageBoxOutgoingCommandRequest,
  ): Promise<MessageBoxOutgoingCommandResponse> {
    const response = await this.send(actor, command);
    expect(response.status).toBe(202);
    return MessageBoxOutgoingCommandResponse.parse(await response.json());
  }
}
