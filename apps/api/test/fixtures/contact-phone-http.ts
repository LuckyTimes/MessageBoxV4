import { createHash, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import {
  openContactsHttpFixture,
  type ContactsHttpFixture,
  type ContactsHttpScenario,
} from './contacts-http.js';
import type { HttpPhoneVector } from './contact-phone-http-vectors.js';

interface PhoneRow {
  readonly id: string;
  readonly displayName: string;
  readonly canonical: string;
  readonly shape: string;
}
interface Snapshot {
  readonly subjectIds: readonly string[];
  readonly rows: readonly PhoneRow[];
  readonly audit: number;
}
interface RequestInput {
  readonly path: string;
  readonly method: 'GET' | 'POST';
  readonly headers: Record<string, string>;
  readonly body: Buffer;
}
interface RawReply {
  readonly status: number;
  readonly body: string;
  readonly bodyBase64: string;
  readonly sha256: string;
  readonly contentType: string | null;
}
interface PositiveControl {
  readonly id: string | null;
  readonly created: RawReply;
  readonly listed: RawReply;
}
export interface HttpPhoneReceipt {
  readonly vector: Pick<HttpPhoneVector, 'id' | 'index' | 'group' | 'expectation'>;
  readonly request: {
    readonly path: string;
    readonly method: string;
    readonly contentType: string | null;
    readonly contentEncoding: string | null;
    readonly bodyBase64: string;
    readonly sha256: string;
    readonly bytes: number;
  };
  readonly before: Snapshot;
  readonly reply: RawReply;
  readonly after: Snapshot;
  readonly newRows: readonly PhoneRow[];
  readonly list: RawReply | null;
  readonly positive: PositiveControl | null;
}
function bytes(value: string | Buffer): Buffer {
  return typeof value === 'string' ? Buffer.from(value, 'utf8') : Buffer.from(value);
}
function digest(value: Buffer): string {
  return createHash('sha256').update(value).digest('hex');
}
async function send(app: ContactsHttpFixture, request: RequestInput): Promise<RawReply> {
  const response = await fetch(app.origin + request.path, {
    method: request.method,
    headers: request.headers,
    ...(request.method === 'GET' ? {} : { body: request.body }),
    signal: AbortSignal.timeout(10000),
  });
  const raw = Buffer.from(await response.arrayBuffer());
  return {
    status: response.status,
    body: raw.toString('utf8'),
    bodyBase64: raw.toString('base64'),
    sha256: digest(raw),
    contentType: response.headers.get('content-type'),
  };
}
async function snapshot(
  app: ContactsHttpFixture,
  scenario: ContactsHttpScenario,
): Promise<Snapshot> {
  const sql =
    'SELECT (SELECT coalesce(jsonb_agg(id ORDER BY id),\'[]\'::jsonb) FROM messaging.subjects WHERE tenant_id=$1) AS "subjectIds",' +
    "(SELECT coalesce(jsonb_agg(jsonb_build_object('id',c.id,'displayName',s.display_name,'canonical',c.phones::text,'shape',jsonb_typeof(c.phones)) ORDER BY c.id),'[]'::jsonb) FROM messaging.contacts c JOIN messaging.subjects s ON s.id=c.id AND s.tenant_id=c.tenant_id WHERE c.tenant_id=$1) AS rows," +
    "(SELECT count(*)::int FROM audit.events WHERE tenant_id=$1 AND action='contact.create') AS audit";
  const result = await app.access.database.admin.query<Snapshot>(sql, [scenario.tenantId]);
  const row = result.rows[0];
  if (!row) throw new Error('Missing actual case snapshot');
  return row;
}
function parameters(
  vector: HttpPhoneVector,
  scenario: ContactsHttpScenario,
  app: ContactsHttpFixture,
  body: Buffer,
): RequestInput {
  const headers = { ...app.headers(scenario) };
  headers['content-type'] = vector.contentType ?? 'application/json';
  if (vector.contentEncoding) headers['content-encoding'] = vector.contentEncoding;
  if (vector.authority === 'missing-cookie') delete headers['cookie'];
  if (vector.authority === 'invalid-cookie') headers['cookie'] = 'mb_session=invalid';
  if (vector.authority === 'wrong-origin') headers['origin'] = 'https://wrong.invalid';
  if (vector.authority === 'missing-csrf') delete headers['x-csrf-token'];
  if (vector.authority === 'wrong-csrf') headers['x-csrf-token'] = 'invalid';
  return {
    path: vector.path ?? '/api/v1/contacts',
    method: vector.method ?? 'POST',
    headers,
    body,
  };
}
function outputDirectory(): string {
  const run = process.env['RUN_ID'];
  if (process.env['TASK_ID'] !== 'MB4-033' || !run || !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}$/.test(run))
    throw new Error('Missing owned HTTP run identity');
  const path = resolve('.cache/messagebox-v4/MB4-033', run, 'http-evidence');
  if (existsSync(path)) throw new Error('HTTP evidence already exists');
  mkdirSync(path + '/cases', { recursive: true });
  return path;
}

export class ContactPhoneHttpFixture {
  constructor(
    private readonly apps: readonly ContactsHttpFixture[],
    private readonly directory: string,
  ) {}

  async measure(vector: HttpPhoneVector): Promise<HttpPhoneReceipt> {
    const app = this.apps[Math.floor(vector.index / 22)];
    if (!app) throw new Error('Missing bounded fixture lane');
    if (vector.authority === 'foreign-list') return this.foreignList(app, vector);
    const scenario = await app.seed({ role: 'tenant_admin', actorOwner: false });
    const body =
      vector.authority === 'foreign-group'
        ? await this.foreignGroup(app, bytes(vector.body))
        : bytes(vector.body);
    const request = parameters(vector, scenario, app, body);
    const before = await snapshot(app, scenario);
    const reply = await send(app, request);
    const after = await snapshot(app, scenario);
    const previous = new Set(before.rows.map((row) => row.id));
    const newRows = after.rows.filter((row) => !previous.has(row.id));
    const first = newRows[0];
    const list = first
      ? await send(app, {
          path: '/api/v1/contacts?q=' + encodeURIComponent(first.displayName),
          method: 'GET',
          headers: app.headers(scenario),
          body: Buffer.alloc(0),
        })
      : null;
    return this.record({ vector, request, before, reply, after, newRows, list, positive: null });
  }

  private async foreignGroup(app: ContactsHttpFixture, body: Buffer): Promise<Buffer> {
    const foreign = await app.seed({ role: 'tenant_admin', actorOwner: false });
    const id = randomUUID();
    await app.access.database.admin.query(
      'INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,$3)',
      [id, foreign.tenantId, 'Foreign phone group'],
    );
    const raw = body.toString('utf8');
    if (!raw.endsWith('}')) throw new Error('Invalid controlled group body');
    return Buffer.from(raw.slice(0, -1) + ',"group_id":"' + id + '"}');
  }

  private async foreignList(
    app: ContactsHttpFixture,
    vector: HttpPhoneVector,
  ): Promise<HttpPhoneReceipt> {
    const owner = await app.seed({ role: 'tenant_admin', actorOwner: false });
    const foreign = await app.seed({ role: 'tenant_admin', actorOwner: false });
    const name = 'Protected ' + randomUUID();
    const path = '/api/v1/contacts?q=' + encodeURIComponent(name);
    const created = await send(app, {
      path: '/api/v1/contacts',
      method: 'POST',
      headers: app.headers(owner),
      body: Buffer.from('{"display_name":"' + name + '","phones":["+protected"]}'),
    });
    const ownerRows = await snapshot(app, owner);
    const listed = await send(app, {
      path,
      method: 'GET',
      headers: app.headers(owner),
      body: Buffer.alloc(0),
    });
    const request = {
      path,
      method: 'GET' as const,
      headers: app.headers(foreign),
      body: Buffer.alloc(0),
    };
    const before = await snapshot(app, foreign);
    const reply = await send(app, request);
    const after = await snapshot(app, foreign);
    return this.record({
      vector,
      request,
      before,
      reply,
      after,
      newRows: after.rows,
      list: null,
      positive: { id: ownerRows.rows[0]?.id ?? null, created, listed },
    });
  }

  private record(input: {
    readonly vector: HttpPhoneVector;
    readonly request: RequestInput;
    readonly before: Snapshot;
    readonly reply: RawReply;
    readonly after: Snapshot;
    readonly newRows: readonly PhoneRow[];
    readonly list: RawReply | null;
    readonly positive: PositiveControl | null;
  }): HttpPhoneReceipt {
    const { vector, request } = input;
    const receipt: HttpPhoneReceipt = {
      vector: {
        id: vector.id,
        index: vector.index,
        group: vector.group,
        expectation: vector.expectation,
      },
      request: {
        path: request.path,
        method: request.method,
        contentType: request.headers['content-type'] ?? null,
        contentEncoding: request.headers['content-encoding'] ?? null,
        bodyBase64: request.body.toString('base64'),
        sha256: digest(request.body),
        bytes: request.body.length,
      },
      before: input.before,
      reply: input.reply,
      after: input.after,
      newRows: input.newRows,
      list: input.list,
      positive: input.positive,
    };
    const encoded = JSON.stringify(receipt, null, 2) + '\n';
    if (Buffer.byteLength(encoded) > 1024 * 1024) throw new Error('Case receipt limit exceeded');
    const name = String(vector.index).padStart(2, '0') + '-' + vector.id + '.json';
    writeFileSync(this.directory + '/cases/' + name, encoded, { flag: 'wx' });
    return receipt;
  }

  async close(): Promise<void> {
    const closed: number[] = [];
    for (const [lane, app] of this.apps.entries()) {
      await app.close();
      closed.push(lane);
    }
    writeFileSync(
      this.directory + '/cleanup.json',
      JSON.stringify({ closedLanes: closed }) + '\n',
      { flag: 'wx' },
    );
  }
}
export async function openContactPhoneHttpFixture(): Promise<ContactPhoneHttpFixture> {
  const directory = outputDirectory();
  const apps: ContactsHttpFixture[] = [];
  try {
    for (let lane = 0; lane < 3; lane += 1) apps.push(await openContactsHttpFixture());
    return new ContactPhoneHttpFixture(apps, directory);
  } catch (error: unknown) {
    await Promise.all(apps.map((app) => app.close()));
    throw error;
  }
}
