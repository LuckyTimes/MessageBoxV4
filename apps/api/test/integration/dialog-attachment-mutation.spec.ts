import { createHash, randomUUID } from 'node:crypto';
import { chmod, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import {
  AttachmentUploadResponse,
  MessageBoxDialogSnapshotResponse,
  MessageBoxDialogTransferResponse,
} from '@app/contracts';
import pg from 'pg';
import { z } from 'zod';
import { afterAll, beforeAll, expect, it } from 'vitest';

const base = 'http://127.0.0.1:18083/api/v1/';
const origin = 'https://a06.example.invalid';
const prefix = 'dialog-embed';
const bytes = Buffer.from('synthetic scoped attachment');
const auth = z.object({ cookie: z.string(), 'x-csrf-token': z.string() });
const resource = z.object({
  subject: z.uuid(),
  session: z.uuid(),
  message: z.uuid(),
  second: z.uuid(),
  assignment: z.int(),
});
const session = z.object({
  headers: z.object({ authorization: z.string(), 'x-messagebox-scope-revision': z.literal('1') }),
  sub: z.string(),
  mapPath: z.string(),
  userId: z.uuid(),
});
const fixture = z.object({
  dialog: session,
  admin: session,
  tenant: z.uuid(),
  next: z.uuid(),
  owner: auth,
  cookie: auth,
  otherCookie: auth,
  mutation: resource,
  foreignMutation: resource,
  otherMutation: resource,
  hiddenMutation: z.object({ message: z.uuid() }),
});
type Resource = z.infer<typeof resource>;

let data: z.infer<typeof fixture>;
let dialog: z.infer<typeof session>;
let db: pg.Client | undefined;
let storage: string;

function request(
  path: string,
  method: string,
  headers: Record<string, string> = {},
  input?: object,
) {
  const values = new Headers(headers);
  values.set('origin', origin);
  if (input) values.set('content-type', 'application/json');
  return fetch(base + path, { method, headers: values, body: JSON.stringify(input) });
}

async function body(pending: Promise<Response>, status: number): Promise<unknown> {
  const response = await pending;
  const result: unknown = await response.json();
  expect(response.status, JSON.stringify(result)).toBe(status);
  return result;
}

async function deny(pending: Promise<Response>, status: number, code: string): Promise<void> {
  const response = await pending;
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(response.headers.get('set-cookie')).toBeNull();
  expect(await body(Promise.resolve(response), status)).toMatchObject({ error: { code } });
}

function control(target: Resource, key = randomUUID()) {
  return {
    session_id: target.session,
    dialog_generation: 7,
    assignment_version: target.assignment,
    key,
  };
}

function upload(path: string, headers: Record<string, string>, value: object, content = bytes) {
  const form = 'a06-synthetic-boundary';
  const fields = new Headers(headers);
  fields.set('origin', origin);
  fields.set('content-type', 'multipart/form-data; boundary=' + form);
  const raw = Buffer.concat([
    Buffer.from(
      `--${form}\r\nContent-Disposition: form-data; name="control"\r\n\r\n${JSON.stringify({ kind: 'document', ...value })}\r\n--${form}\r\nContent-Disposition: form-data; name="file"; filename="synthetic.txt"\r\nContent-Type: text/plain\r\n\r\n`,
    ),
    content,
    Buffer.from(`\r\n--${form}--\r\n`),
  ]);
  return fetch(base + path + '/attachments', { method: 'POST', headers: fields, body: raw });
}

function attach(path: string, headers: Record<string, string>, message: string, value: object) {
  return request(path + '/messages/' + message + '/attachments', 'POST', headers, value);
}

function accepted(response: Promise<Response>): Promise<AttachmentUploadResponse> {
  return body(response, 200).then((value) => AttachmentUploadResponse.parse(value));
}

async function uploads() {
  if (!db) throw new Error('Missing fixture database');
  const { rows } = await db.query<{ id: string; key: string; subject_id: string }>(
    'SELECT id, subject_id, uploader_id, key, state, message_id, attachment_id, association_key FROM media.attachment_uploads ORDER BY id',
  );
  return rows;
}

async function associations() {
  if (!db) throw new Error('Missing fixture database');
  const { rows } = await db.query<{ id: string; message_id: string }>(
    'SELECT id, message_id FROM media.attachments ORDER BY id',
  );
  return rows;
}

async function privateBytes(id: string) {
  if (!db) throw new Error('Missing fixture database');
  const { rows } = await db.query<{ storage_key: string }>(
    'SELECT storage_key FROM media.attachment_uploads WHERE id=$1',
    [id],
  );
  const [{ storage_key: storageKey }] = z
    .tuple([z.object({ storage_key: z.string() })])
    .parse(rows);
  const file = createHash('sha256').update(storageKey).digest('hex');
  return readFile(join(storage, data.tenant, file));
}

beforeAll(async () => {
  storage = z
    .string()
    .regex(/^\/workspace\/\.cache\/a06-storage-[A-Za-z0-9]{10}$/u)
    .parse(process.env['MESSAGEBOX_MEDIA_STORAGE_ROOT']);
  data = fixture.parse(JSON.parse(await readFile(join(storage, 'fixture.json'), 'utf8')));
  const url = new URL(z.string().parse(process.env['DATABASE_BOOTSTRAP_URL']));
  expect(url.host).toBe('127.0.0.1:15433');
  expect(url.pathname).toBe('/mb4_synthetic_verify');
  expect(url.username).toBe('mb4_fixture_admin');
  db = new pg.Client({ connectionString: url.href });
  await db.connect();
  const admission = await db.query(
    "SELECT shobj_description(oid, 'pg_database') AS marker FROM pg_database WHERE datname=current_database()",
  );
  expect(admission.rows).toEqual([{ marker: 'messagebox-fixture:mb4083_a06_052_002' }]);
  dialog = data.dialog;
}, 90000);

afterAll(async () => {
  await db?.end();
});

it('uploads and attaches twice idempotently and preserves both exact associations', async () => {
  const { mutation } = data;
  const first = control(mutation);
  const uploaded = await accepted(upload(prefix, dialog.headers, first));
  expect(uploaded).toMatchObject({
    state: 'uploaded',
    subject_id: mutation.subject,
    message_id: null,
    filename: 'synthetic.txt',
    mime: 'text/plain',
    bytes: bytes.length,
    sha256: createHash('sha256').update(bytes).digest('hex'),
  });
  expect(await privateBytes(uploaded.id)).toEqual(bytes);
  expect(await accepted(upload(prefix, dialog.headers, first))).toEqual(uploaded);
  await deny(
    upload(prefix, dialog.headers, first, Buffer.from('different bytes')),
    409,
    'VERSION_CONFLICT',
  );

  const bind = { ...control(mutation), upload_id: uploaded.id };
  const attachFirst = () => accepted(attach(prefix, dialog.headers, mutation.message, bind));
  const associated = await attachFirst();
  expect(associated).toMatchObject({
    id: uploaded.id,
    message_id: mutation.message,
  });
  const attachmentId = z.uuid().parse(associated.attachment_id);
  expect(await attachFirst()).toEqual(associated);

  const second = await accepted(upload(prefix, dialog.headers, control(mutation)));
  const bindSecond = { ...control(mutation), upload_id: second.id };
  await deny(
    attach(prefix, dialog.headers, mutation.message, bindSecond),
    409,
    'ASSIGNMENT_CONFLICT',
  );
  const other = await accepted(attach(prefix, dialog.headers, mutation.second, bindSecond));
  expect(other.attachment_id).not.toBe(associated.attachment_id);
  await deny(attach(prefix, dialog.headers, mutation.second, bind), 409, 'VERSION_CONFLICT');
  expect((await uploads()).filter((row) => row.subject_id === mutation.subject)).toHaveLength(2);
  expect((await associations()).filter((row) => row.message_id === mutation.message)).toEqual([
    { id: associated.attachment_id, message_id: mutation.message },
  ]);
  expect((await associations()).filter((row) => row.message_id === mutation.second)).toEqual([
    { id: other.attachment_id, message_id: mutation.second },
  ]);
  const path = `${prefix}/attachments/${attachmentId}/content?dialog_generation=7&message_id=${mutation.message}`;
  const read = await request(path, 'GET', dialog.headers);
  expect(read.status).toBe(200);
  expect(Buffer.from(await read.arrayBuffer())).toEqual(bytes);
}, 90000);

it('denies foreign, cross-tenant and hidden nested messages and uploads without changing associations', async () => {
  const { cookie, mutation, foreignMutation, otherMutation } = data;
  const foreign = await accepted(
    upload('subjects/' + foreignMutation.subject, cookie, control(foreignMutation)),
  );
  const other = await accepted(
    upload('subjects/' + otherMutation.subject, data.otherCookie, control(otherMutation)),
  );
  const target = await accepted(upload(prefix, dialog.headers, control(mutation)));
  const before = [await uploads(), await associations()];
  const own = { ...control(mutation), upload_id: target.id };
  const missing = (message: string, uploadId = target.id) =>
    deny(
      attach(prefix, dialog.headers, message, { ...own, upload_id: uploadId }),
      404,
      'RESOURCE_UNAVAILABLE',
    );
  await missing(foreignMutation.message);
  await missing(otherMutation.message);
  await missing(data.hiddenMutation.message);
  await missing(mutation.message, foreign.id);
  await missing(mutation.message, other.id);
  expect([await uploads(), await associations()]).toEqual(before);
}, 90000);

it('requires exact revision, current ownership, strict selectors and dialog-only credentials', async () => {
  const { mutation, foreignMutation } = data;
  const value = control(mutation);
  const before = await uploads();
  const send = (values: object, headers = dialog.headers) => upload(prefix, headers, values);
  await deny(send(value, data.admin.headers), 409, 'OWNERSHIP_CHANGED');
  await deny(send(value, { ...dialog.headers, ...data.cookie }), 403, 'ACCESS_DENIED');
  await deny(upload(prefix, data.cookie, value), 403, 'ACCESS_DENIED');
  expect(
    await body(upload('subjects/' + mutation.subject, dialog.headers, value), 403),
  ).toMatchObject({ error: { code: 'ACCESS_DENIED' } });
  await deny(
    upload(prefix, { authorization: dialog.headers.authorization }, value),
    409,
    'VERSION_CONFLICT',
  );
  const stale = { ...value, assignment_version: value.assignment_version + 1 };
  await deny(send(stale), 409, 'ASSIGNMENT_CONFLICT');
  await deny(send({ ...value, session_id: foreignMutation.session }), 409, 'OWNERSHIP_CHANGED');
  const selector = { ...value, subject_id: foreignMutation.subject };
  await deny(send(selector), 422, 'VALIDATION_FAILED');
  await deny(
    attach(prefix, dialog.headers, mutation.message, { ...selector, upload_id: randomUUID() }),
    422,
    'VALIDATION_FAILED',
  );
  expect(await uploads()).toEqual(before);
}, 90000);

it('keeps a durable cleanup row when the private store rejects a prepared write', async () => {
  const value = control(data.mutation);
  await chmod(storage, 0o755);
  try {
    await deny(upload(prefix, dialog.headers, value), 503, 'DEPENDENCY_UNAVAILABLE');
  } finally {
    await chmod(storage, 0o700);
  }
  expect((await uploads()).filter((row) => row.key === value.key)).toEqual([
    expect.objectContaining({ state: 'cleanup', attachment_id: null, message_id: null }),
  ]);
  await deny(upload(prefix, dialog.headers, value), 409, 'VERSION_CONFLICT');
}, 90000);

it('rejects stale and revoked credentials after a committed transfer', async () => {
  const { mutation } = data;
  const snapshot = MessageBoxDialogSnapshotResponse.parse(
    await body(request(prefix + '/snapshot', 'GET', dialog.headers), 200),
  ).current;
  const transfer = request(prefix + '/transfer', 'POST', dialog.headers, {
    subjectId: mutation.subject,
    idempotencyKey: randomUUID(),
    targetGroupId: data.next,
    expectedVersion: snapshot.subject_version,
    expectedAssignmentVersion: snapshot.assignment_version,
    expectedGeneration: snapshot.dialog_generation,
  });
  expect(MessageBoxDialogTransferResponse.parse(await body(transfer, 200)).scopeRevision).toBe(2);
  const value = control(mutation);
  const route = () =>
    attach(prefix, dialog.headers, mutation.message, { ...value, upload_id: randomUUID() });
  const before = await uploads();
  await deny(upload(prefix, dialog.headers, value), 409, 'VERSION_CONFLICT');
  await deny(route(), 409, 'VERSION_CONFLICT');
  await body(
    request(dialog.mapPath, 'PUT', data.owner, {
      expectedRevision: 3,
      subject: dialog.sub,
      userId: dialog.userId,
      enabled: false,
    }),
    200,
  );
  await deny(
    upload(prefix, { ...dialog.headers, 'x-messagebox-scope-revision': '2' }, value),
    403,
    'ACCESS_DENIED',
  );
  await deny(route(), 403, 'ACCESS_DENIED');
  expect(await uploads()).toEqual(before);
}, 90000);
