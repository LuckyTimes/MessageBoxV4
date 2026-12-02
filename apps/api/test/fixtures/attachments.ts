import { guardAttachmentAction, attachmentHttpAction } from './attachment-bounded-core.js';
import { request } from 'node:http';
import { AppConfig } from '#platform/config/app-config';
import { AttachmentWorkflows } from './attachment-workflows.js';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { AttachmentUploadResponse, type AttachmentUploadControl } from '@app/contracts';
import {
  deriveLocalSessionCsrf,
  hashLocalCsrf,
} from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import {
  openIntegrationFixture,
  type IntegrationFixture,
  type IntegrationScenario,
} from './integration-scope.js';
import {
  extraAttachmentFile,
  AttachmentStorageFixture,
  AttachmentHttpProcess,
  attachmentEvidence,
  attachmentJournal,
  attachmentRuntimeUrl,
} from './attachment-storage.js';

export interface AttachmentScenario extends IntegrationScenario {
  readonly csrf: string;
}
const origin = 'https://attachment-fixture.invalid';
export class AttachmentsFixture {
  private readonly http = new AttachmentHttpProcess();
  private base = '';
  readonly tenants: string[] = [];
  readonly storage = new AttachmentStorageFixture();
  readonly workflows: AttachmentWorkflows;
  constructor(
    readonly baseFixture: IntegrationFixture,
    runtimeUrl: string,
  ) {
    baseFixture.access.observeSeeds(async (tenantId) => {
      attachmentJournal({ kind: 'tenant-reserved', tenantId });
      await Promise.resolve();
    });
    this.workflows = new AttachmentWorkflows(
      baseFixture,
      new AppConfig({
        DATABASE_URL: runtimeUrl,
        NODE_ENV: 'test',
        MESSAGEBOX_MEDIA_STORAGE_ROOT: this.storage.root,
      }),
    );
  }
  async open(): Promise<void> {
    await this.storage.open();
    this.base = await this.http.open(this.storage.root);
  }
  async seed(
    purpose: 'full_iframe' | 'dialog_iframe' = 'dialog_iframe',
  ): Promise<AttachmentScenario> {
    guardAttachmentAction();
    const c = await this.baseFixture.seed(purpose);
    this.tenants.push(c.auth.tenantId);
    const csrf = deriveLocalSessionCsrf(c.auth.cookie);
    await this.baseFixture.access.database.admin.query(
      'UPDATE identity.local_auth_sessions SET csrf_hash=$1 WHERE tenant_id=$2 AND id=$3',
      [hashLocalCsrf(csrf), c.auth.tenantId, c.auth.sessionId],
    );
    return { ...c, csrf };
  }
  control(c: AttachmentScenario, kind: 'document' | 'voice' = 'document'): AttachmentUploadControl {
    return {
      key: randomUUID(),
      session_id: c.sessionId,
      dialog_generation: 0,
      assignment_version: 0,
      kind,
    };
  }
  headers(c: AttachmentScenario): Record<string, string> {
    return { cookie: 'mb_session=' + c.auth.cookie, origin, 'x-csrf-token': c.csrf };
  }
  upload(
    c: AttachmentScenario,
    options: Readonly<{
      bytes?: Uint8Array;
      control?: AttachmentUploadControl;
      mime?: string;
      filename?: string;
      subjectId?: string;
      headers?: Readonly<Record<string, string>>;
      rawControl?: unknown;
      secondFile?: boolean;
    }> = {},
  ): Promise<Response> {
    return this.prepareUpload(c, options)();
  }
  prepareUpload(
    c: AttachmentScenario,
    options: NonNullable<Parameters<AttachmentsFixture['upload']>[1]> = {},
  ): () => Promise<Response> {
    const boundary = 'mb4-' + randomUUID();
    const bytes = options.bytes ?? Buffer.from('synthetic document');
    const control = options.control ?? this.control(c);
    const payload = Buffer.concat([
      Buffer.from(
        '--' +
          boundary +
          '\r\nContent-Disposition: form-data; name="control"\r\n\r\n' +
          JSON.stringify(options.rawControl ?? control) +
          '\r\n--' +
          boundary +
          '\r\nContent-Disposition: form-data; name="file"; filename="' +
          (options.filename ?? 'fixture.txt') +
          '"\r\nContent-Type: ' +
          (options.mime ?? 'text/plain') +
          '\r\n\r\n',
      ),
      bytes,
      extraAttachmentFile(boundary, options.secondFile ?? false),
      Buffer.from('\r\n--' + boundary + '--\r\n'),
    ]);
    return () =>
      attachmentHttpAction(() =>
        fetch(
          this.base + '/api/v1/subjects/' + (options.subjectId ?? c.subjectId) + '/attachments',
          {
            method: 'POST',
            headers: {
              ...this.headers(c),
              ...options.headers,
              'content-type': 'multipart/form-data; boundary=' + boundary,
            },
            body: payload,
          },
        ),
      );
  }
  async interruptUpload(c: AttachmentScenario): Promise<unknown> {
    await this.http.request({ action: 'cancel-arm' });
    const boundary = 'cancel-' + randomUUID();
    const prefix =
      '--' +
      boundary +
      '\r\nContent-Disposition: form-data; name="control"\r\n\r\n' +
      JSON.stringify(this.control(c)) +
      '\r\n--' +
      boundary +
      '\r\nContent-Disposition: form-data; name="file"; filename="partial.txt"\r\n' +
      'Content-Type: text/plain\r\n\r\nactual partial bytes';
    const pending = request(this.base + '/api/v1/subjects/' + c.subjectId + '/attachments', {
      method: 'POST',
      headers: {
        ...this.headers(c),
        'content-type': 'multipart/form-data; boundary=' + boundary,
        'x-mb4-cancel-witness': 'partial',
        'content-length': Buffer.byteLength(prefix) + 65536,
      },
    });
    const closed = new Promise<void>((accept) => {
      pending.once('close', accept);
    });
    pending.on('error', (error: NodeJS.ErrnoException) => {
      attachmentJournal({ kind: 'cancel-client-error', code: error.code });
    });
    try {
      pending.write(prefix);
      const received = await this.http.request({ action: 'cancel-received' });
      pending.destroy();
      await closed;
      const finished = await this.http.request({ action: 'cancel-finished' });
      return { received, finished, prefixBytes: Buffer.byteLength(prefix) };
    } finally {
      pending.destroy();
    }
  }
  associate(
    c: AttachmentScenario,
    uploadId: string,
    key = randomUUID(),
    messageId = c.messageId,
  ): Promise<Response> {
    return attachmentHttpAction(() =>
      fetch(
        this.base + '/api/v1/subjects/' + c.subjectId + '/messages/' + messageId + '/attachments',
        {
          method: 'POST',
          headers: { ...this.headers(c), 'content-type': 'application/json' },
          body: JSON.stringify({
            upload_id: uploadId,
            key,
            session_id: c.sessionId,
            dialog_generation: 0,
            assignment_version: 0,
          }),
        },
      ),
    );
  }
  controlBarrier(action: 'barrier' | 'written' | 'release'): Promise<unknown> {
    return this.http.request({ action });
  }
  fault(
    kind: 'write' | 'rename' | 'finalize' | 'cleanup' | 'commit' | 'recover',
  ): Promise<unknown> {
    guardAttachmentAction();
    return this.http.request({ action: 'fault', fault: kind });
  }
  async states(c: AttachmentScenario): Promise<readonly string[]> {
    const result = await this.baseFixture.access.database.admin.query(
      'SELECT state FROM media.attachment_uploads WHERE tenant_id=$1',
      [c.auth.tenantId],
    );
    return z
      .array(z.object({ state: z.string() }))
      .parse(result.rows)
      .map((row) => row.state);
  }
  read(c: AttachmentScenario, uploadId: string, messageId: string | null = null): Promise<unknown> {
    return this.http.request({
      action: 'read',
      cookie: c.auth.cookie,
      subjectId: c.subjectId,
      uploadId,
      messageId,
    });
  }
  recover(c: AttachmentScenario): Promise<unknown> {
    return this.http.request({
      action: 'recover',
      cookie: c.auth.cookie,
      subjectId: c.subjectId,
      messageId: null,
    });
  }
  purge(c: AttachmentScenario): Promise<unknown> {
    return this.http.request({
      action: 'purge',
      cookie: c.auth.cookie,
      subjectId: c.subjectId,
      messageId: null,
    });
  }
  async raceResult(response: Response): Promise<AttachmentUploadResponse | null> {
    if (response.status === 200) return this.result(response);
    if (response.status !== 409) throw new Error('Unexpected racing upload status');
    z.object({ error: z.object({ code: z.literal('TRANSACTION_BUSY') }) }).parse(
      await response.json(),
    );
    return null;
  }
  async result(response: Response): Promise<AttachmentUploadResponse> {
    if (response.status !== 200)
      throw new Error('Attachment HTTP status ' + String(response.status));
    return AttachmentUploadResponse.parse(await response.json());
  }
  async rows(c: AttachmentScenario): Promise<number> {
    const result = await this.baseFixture.access.database.admin.query(
      'SELECT count(*)::int AS count FROM media.attachment_uploads WHERE tenant_id=$1',
      [c.auth.tenantId],
    );
    return z.object({ count: z.number() }).parse(result.rows[0]).count;
  }
  async restartAfterCrash(): Promise<void> {
    guardAttachmentAction();
    await this.http.crash();
    this.base = await this.http.open(this.storage.root);
  }
  async close(): Promise<void> {
    await this.http.close();
    await this.baseFixture.access.database.admin.query(
      'DELETE FROM media.attachment_uploads WHERE tenant_id = ANY($1::uuid[])',
      [this.tenants],
    );
    await this.baseFixture.access.database.admin.query(
      'DELETE FROM media.attachments WHERE tenant_id = ANY($1::uuid[])',
      [this.tenants],
    );
    await this.baseFixture.close();
    const fileCount = (await this.storage.files()).length;
    await this.storage.close();
    await attachmentEvidence({
      appClosed: true,
      plannedCrashes: this.http.plannedCrashes,
      tenantCount: this.tenants.length,
      uploadsDeleted: true,
      descriptorsDeleted: true,
      storageFilesRemoved: fileCount,
    });
  }
}
export async function openAttachmentsFixture(): Promise<AttachmentsFixture> {
  const f = new AttachmentsFixture(await openIntegrationFixture(), await attachmentRuntimeUrl());
  try {
    await f.open();
    return f;
  } catch (error: unknown) {
    await f.close();
    throw error;
  }
}
