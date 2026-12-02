import { openAccessFixture } from './media-delivery-access.js';
import { guardAttachmentAction, attachmentHttpAction } from './media-delivery-http.js';
import { AppConfig } from '#platform/config/app-config';
import { AttachmentWorkflows } from './media-delivery-workflows.js';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';
import { AttachmentUploadResponse, type AttachmentUploadControl } from '@app/contracts';
import {
  deriveLocalSessionCsrf,
  hashLocalCsrf,
} from '../../src/modules/identity/infrastructure/local-auth-csrf.js';
import { IntegrationFixture, type IntegrationScenario } from './integration-scope.js';
import {
  drainDeliveryWork,
  extraAttachmentFile,
  AttachmentStorageFixture,
  AttachmentHttpProcess,
  attachmentEvidence,
  attachmentJournal,
  attachmentRuntimeUrl,
} from './media-delivery-http.js';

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
  async result(response: Response): Promise<AttachmentUploadResponse> {
    if (response.status !== 200)
      throw new Error('Attachment HTTP status ' + String(response.status));
    return AttachmentUploadResponse.parse(await response.json());
  }
  deliveryControl(input: Readonly<Record<string, unknown>>): Promise<unknown> {
    return this.http.request(input);
  }
  async close(): Promise<void> {
    await this.http.close();
    await drainDeliveryWork();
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
  const f = new AttachmentsFixture(
    new IntegrationFixture(await openAccessFixture()),
    await attachmentRuntimeUrl(),
  );
  try {
    await f.open();
    return f;
  } catch (error: unknown) {
    try {
      await f.close();
    } catch (cleanupError) {
      throw new AggregateError([error, cleanupError], 'Delivery startup and cleanup failed', {
        cause: cleanupError,
      });
    }
    throw error;
  }
}
