import { createHash, generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { get, type IncomingMessage } from 'node:http';
import { join } from 'node:path';
import {
  MediaDeliveryStateResponse,
  MessageBoxDialogExchangeResponse,
  MessageBoxDialogLaunchResponse,
  MessageBoxDialogSnapshotResponse,
  MessageBoxDialogTransferResponse,
  MessageBoxHistoryResponse,
} from '@app/contracts';
import { z } from 'zod';
import { beforeAll, expect, it } from 'vitest';
const origin = 'https://a06.example.invalid';
const issuer = 'https://issuer.a06.example.invalid';
const audience = 'dialog-a06';
const base = 'http://127.0.0.1:18083/api/v1/';
const key = generateKeyPairSync('rsa', { modulusLength: 2048 });
const bytes = Buffer.alloc(131073, 'synthetic attachment content');
const streamLength = 8 * 1024 * 1024;
const digest = (data: string | Buffer) => createHash('sha256').update(data).digest('hex');

function request(
  path: string,
  method: string,
  headers: Record<string, string> = {},
  data?: object,
) {
  const fields = new Headers(headers);
  fields.set('origin', origin);
  if (data) fields.set('content-type', 'application/json');
  return fetch(base + path, {
    method,
    headers: fields,
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(20000),
  });
}

async function body(pending: Promise<Response> | Response, status: number): Promise<unknown> {
  const response = await pending;
  const result: unknown = await response.json();
  expect(response.status, 'HTTP ' + new URL(response.url).pathname).toBe(status);
  return result;
}

const attachment = z.object({ id: z.uuid(), message: z.uuid(), subject: z.uuid() });
const local = z.object({ cookie: z.string(), 'x-csrf-token': z.string() });
const fixture = z.object({
  tenant: z.uuid(),
  actor: z.uuid(),
  next: z.uuid(),
  owner: local,
  cookie: local,
  own: attachment,
  foreign: attachment,
  other: attachment,
  closed: attachment,
  stream: attachment,
});

async function launch(data: z.infer<typeof fixture>, subject: string) {
  const integration = randomUUID(),
    mapping = randomUUID(),
    external = 'A06 subject';
  const config = {
    name: 'A06 integration',
    issuer,
    dialogAudience: audience,
    cabinetAudience: 'cabinet-a06',
    logoutMode: 'backchannel',
    keys: [{ id: 'key', publicKey: key.publicKey.export({ type: 'spki', format: 'pem' }) }],
    origins: [origin],
  };
  const path = 'integrations/' + integration;
  const create = request('integrations', 'POST', data.owner, { id: integration, config });
  const { secret } = z.object({ secret: z.string() }).parse(await body(create, 201));
  await body(
    request(path, 'PATCH', data.owner, { expectedRevision: 1, enabled: true, config }),
    200,
  );
  const mapPath = path + '/mappings/' + mapping;
  const change = (expectedRevision: number, enabled: boolean) =>
    body(
      request(mapPath, 'PUT', data.owner, {
        expectedRevision,
        subject: external,
        userId: data.actor,
        enabled,
      }),
      200,
    );
  await change(2, true);
  const iat = Math.floor(Date.now() / 1000);
  const jwt = [
    { alg: 'RS256', kid: 'key' },
    { iss: issuer, aud: audience, sub: external, iat, exp: iat + 240 },
  ]
    .map((part) => Buffer.from(JSON.stringify(part)).toString('base64url'))
    .join('.');
  const assertion =
    jwt + '.' + sign('RSA-SHA256', Buffer.from(jwt), key.privateKey).toString('base64url');
  const integrationAuth = {
    authorization: `Integration mbi1.${data.tenant}.${integration}.${secret}`,
  };
  const launch = request('dialog-embed/launch', 'POST', integrationAuth, {
    assertion,
    parentOrigin: origin,
    subjectId: subject,
  });
  const { reference, code } = MessageBoxDialogLaunchResponse.parse(await body(launch, 201));
  const exchange = request('dialog-embed/exchange', 'POST', {}, { reference, code });
  const session = MessageBoxDialogExchangeResponse.parse(await body(exchange, 200));
  expect(session.scopeRevision).toBe(1);
  return { headers: { authorization: 'Bearer ' + session.bearer }, revoke: () => change(3, false) };
}

type Attachment = z.infer<typeof attachment>;
function route(file: Attachment, content = false, prefix = 'dialog-embed'): string {
  return `${prefix}/attachments/${file.id}${content ? '/content' : ''}?dialog_generation=7&message_id=${file.message}`;
}

function privacy(response: Response): void {
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  expect(response.headers.get('set-cookie')).toBeNull();
  expect(response.headers.get('location')).toBeNull();
}

async function denied(response: Response, status: number, code: string): Promise<void> {
  privacy(response);
  expect(response.headers.get('content-range')).toBeNull();
  expect(response.headers.get('content-disposition')).toBeNull();
  expect(await body(response, status)).toMatchObject({ error: { code } });
}

let data: z.infer<typeof fixture>;
let dialog: Awaited<ReturnType<typeof launch>>;
const revision = { 'x-messagebox-scope-revision': '2' };

beforeAll(async () => {
  const storage = z
    .string()
    .regex(/^\/workspace\/\.cache\/a06-storage-[A-Za-z0-9]{10}$/u)
    .parse(process.env['MESSAGEBOX_MEDIA_STORAGE_ROOT']);
  data = fixture.parse(JSON.parse(await readFile(join(storage, 'fixture.json'), 'utf8')));
  dialog = await launch(data, data.own.subject);
}, 30000);

it('reads exact metadata, full bytes, Range, HEAD and invalid Range', async () => {
  const { own } = data;
  const result = await request(route(own), 'GET', dialog.headers);
  privacy(result);
  expect(result.headers.get('referrer-policy')).toBe('no-referrer');
  const expectedState = { id: own.id, state: 'available', retry_at: null };
  expect(MediaDeliveryStateResponse.parse(await body(result, 200))).toEqual(expectedState);
  const full = await request(route(own, true), 'GET', dialog.headers);
  privacy(full);
  expect(full.status).toBe(200);
  expect(full.headers.get('content-disposition')).toMatch(/^attachment;/u);
  expect(digest(Buffer.from(await full.arrayBuffer()))).toBe(digest(bytes));
  const range = await request(route(own, true), 'GET', {
    ...dialog.headers,
    range: 'bytes=65534-65537',
  });
  expect(range.status).toBe(206);
  expect(range.headers.get('content-range')).toBe('bytes 65534-65537/' + String(bytes.length));
  expect(Buffer.from(await range.arrayBuffer())).toEqual(bytes.subarray(65534, 65538));
  const head = await request(route(own, true), 'HEAD', { ...dialog.headers, range: 'bytes=0-0' });
  privacy(head);
  expect(head.status).toBe(200);
  expect(head.headers.get('content-length')).toBe(String(bytes.length));
  expect(head.headers.get('content-range')).toBeNull();
  expect((await head.arrayBuffer()).byteLength).toBe(0);
  const invalid = await request(route(own, true), 'GET', {
    ...dialog.headers,
    range: 'bytes=0-0,2-2',
  });
  expect(invalid.headers.get('content-range')).toBe('bytes */' + String(bytes.length));
  expect(await body(invalid, 416)).toMatchObject({ code: 'RANGE_NOT_SATISFIABLE' });
}, 30000);

it('hides foreign attachments, wrong message associations, tenant B and closed history', async () => {
  const { own, foreign, other, closed } = data;
  const cases = [
    foreign,
    { ...own, message: foreign.message },
    { ...foreign, message: own.message },
    other,
    closed,
  ];
  for (const file of cases) {
    await denied(await request(route(file), 'GET', dialog.headers), 404, 'RESOURCE_UNAVAILABLE');
    await denied(
      await request(route(file, true), 'GET', { ...dialog.headers, range: 'bytes=999999-' }),
      404,
      'RESOURCE_UNAVAILABLE',
    );
  }
  const history = MessageBoxHistoryResponse.parse(
    await body(request('dialog-embed/history', 'GET', dialog.headers), 200),
  );
  expect(history.items.map(({ id }) => id)).toContain(own.message);
  expect(history.items.map(({ id }) => id)).not.toContain(closed.message);
}, 30000);

it('rejects mixed credentials, cabinet route elevation, HEAD metadata and unapproved selectors', async () => {
  const { own, cookie: cookies } = data;
  await denied(
    await request(route(own, true), 'GET', { ...cookies, ...dialog.headers }),
    403,
    'ACCESS_DENIED',
  );
  await denied(await request(route(own), 'GET', cookies), 403, 'ACCESS_DENIED');
  await denied(
    await request(route(own, true, 'subjects/' + own.subject), 'GET', dialog.headers),
    403,
    'ACCESS_DENIED',
  );
  expect((await request(route(own), 'HEAD', dialog.headers)).status).toBe(403);
  expect((await request(route(own) + '&dialog_generation=7', 'GET', dialog.headers)).status).toBe(
    400,
  );
  const cabinetRoute = 'subjects/' + own.subject;
  const cabinetContent = route(own, true, cabinetRoute);
  const cabinet = await request(cabinetContent, 'GET', cookies);
  privacy(cabinet);
  expect(cabinet.status).toBe(200);
  expect(digest(Buffer.from(await cabinet.arrayBuffer()))).toBe(digest(bytes));
  const range = await request(cabinetContent, 'GET', { ...cookies, range: 'bytes=0-7' });
  expect(range.status).toBe(206);
  expect(Buffer.from(await range.arrayBuffer())).toEqual(bytes.subarray(0, 8));
  const head = await request(cabinetContent, 'HEAD', cookies);
  expect(head.status).toBe(200);
  expect((await head.arrayBuffer()).byteLength).toBe(0);
  const history = MessageBoxHistoryResponse.parse(
    await body(request(cabinetRoute + '/history', 'GET', cookies), 200),
  );
  expect(history.items.map(({ id }) => id)).toContain(own.message);
}, 30000);

it('checks the exact scope revision after a committed transfer', async () => {
  const { own } = data;
  const stale = { ...dialog.headers, 'x-messagebox-scope-revision': '1' };
  const snapshot = MessageBoxDialogSnapshotResponse.parse(
    await body(request('dialog-embed/snapshot', 'GET', dialog.headers), 200),
  );
  const {
    subject_version: subjectVersion,
    assignment_version: assignmentVersion,
    dialog_generation: generation,
  } = snapshot.current;
  const transfer = await request('dialog-embed/transfer', 'POST', stale, {
    subjectId: own.subject,
    idempotencyKey: randomUUID(),
    expectedVersion: subjectVersion,
    expectedAssignmentVersion: assignmentVersion,
    expectedGeneration: generation,
    targetGroupId: data.next,
  });
  const result = MessageBoxDialogTransferResponse.parse(await body(transfer, 200));
  expect(result).toEqual({ status: 'transferred', subjectId: own.subject, scopeRevision: 2 });
  await denied(await request(route(own), 'GET', dialog.headers), 409, 'VERSION_CONFLICT');
  await denied(await request(route(own, true), 'GET', stale), 409, 'VERSION_CONFLICT');
  expect((await request(route(own, true), 'HEAD', stale)).status).toBe(409);
  expect((await request(route(own), 'GET', { ...dialog.headers, ...revision })).status).toBe(200);
}, 30000);

async function firstChunk(): Promise<IncomingMessage> {
  return new Promise((resolve, reject) => {
    const req = get(
      base + route(data.stream, true),
      { headers: { ...dialog.headers, ...revision }, signal: AbortSignal.timeout(25000) },
      (response) => {
        response.once('readable', () => {
          resolve(response);
        });
        response.once('error', reject);
      },
    );
    req.once('error', reject);
  });
}

it('halts a backpressured stream after committed revocation and denies subsequent reads', async () => {
  const response = await firstChunk();
  try {
    expect(response.statusCode).toBe(200);
    expect(response.headers['content-length']).toBe(String(streamLength));
    expect(response.readableLength).toBeGreaterThan(0);
    await dialog.revoke();
    let received = 0;
    await expect(async () => {
      for await (const chunk of response)
        received += Buffer.byteLength(z.instanceof(Buffer).parse(chunk));
    }).rejects.toMatchObject({ code: 'ECONNRESET' });
    expect(received).toBeLessThan(streamLength);
  } finally {
    response.destroy();
  }
  const revoked = await request(route(data.own, true), 'GET', {
    ...dialog.headers,
    ...revision,
    range: 'bytes=0-0',
  });
  await denied(revoked, 403, 'ACCESS_DENIED');
  await denied(
    await request(route(data.own), 'GET', { ...dialog.headers, ...revision }),
    403,
    'ACCESS_DENIED',
  );
}, 30000);
