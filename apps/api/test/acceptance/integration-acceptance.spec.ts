import {
  MessageBoxCabinetExchangeResponse,
  MessageBoxCabinetLaunchResponse,
  MessageBoxDialogExchangeResponse,
  MessageBoxDialogLaunchResponse,
  MessageBoxDialogSnapshotResponse,
  MessageBoxIntegrationMappingChangeResponse,
  MessageBoxIntegrationResponse,
  MessageBoxIntegrationSecretResponse,
} from '@app/contracts';
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { z } from 'zod';

const origin = 'https://admin082.invalid';
const subject = 'shared-fixture-subject';
const actor = z.object({
  tenantId: z.uuid(),
  targetId: z.uuid(),
  dialogId: z.uuid(),
  cookie: z.string().min(1),
  csrf: z.string().min(1),
});
const input = z.object({
  base: z.string().regex(/^http:\/\/127\.0\.0\.1:[0-9]+$/),
  a: actor,
  b: actor,
  manager: actor,
});
type Actor = z.infer<typeof actor>;
type Fixture = z.infer<typeof input>;
type Integration = Readonly<{ id: string; credential: string; revision: number }>;
type Grant = Readonly<{ reference: string; code: string }>;
type Observation = Readonly<{ operation: string; expected: unknown; observed: unknown }>;

const observations: Observation[] = [];
let fixture: Fixture;
const key = generateKeyPairSync('rsa', { modulusLength: 2048 });
const parentOrigin = 'https://parent089.invalid';
const config = {
  name: 'Synthetic MB4-089',
  issuer: 'https://issuer089.invalid',
  cabinetAudience: 'cabinet089',
  dialogAudience: 'dialog089',
  keys: [{ id: 'fixture', publicKey: key.publicKey.export({ format: 'pem', type: 'spki' }) }],
  origins: [parentOrigin],
  logoutMode: 'backchannel',
};

function observe(operation: string, expected: unknown, observed: unknown): void {
  observations.push({ operation, expected, observed });
  expect(observed, operation).toEqual(expected);
}

async function http(
  path: string,
  method: string,
  options: Readonly<{ body?: unknown; actor?: Actor; authorization?: string }> = {},
): Promise<Response> {
  const headers = new Headers({ origin, 'content-type': 'application/json' });
  if (options.actor) {
    headers.set('cookie', 'mb_session=' + options.actor.cookie);
    headers.set('x-csrf-token', options.actor.csrf);
  }
  if (options.authorization) headers.set('authorization', options.authorization);
  return fetch(fixture.base + '/api/v1/' + path, {
    method,
    headers,
    redirect: 'error',
    signal: AbortSignal.timeout(8_000),
    ...(options.body === undefined ? {} : { body: JSON.stringify(options.body) }),
  });
}

async function parse<T>(response: Response, schema: z.ZodType<T>): Promise<T> {
  const raw: unknown = await response.json();
  const result = schema.safeParse(raw);
  if (!result.success) throw new Error('Response violates its contract');
  return result.data;
}

async function provision(owner: Actor): Promise<Integration> {
  const id = randomUUID();
  const path = 'integrations/' + id;
  const created = await http('integrations', 'POST', { actor: owner, body: { id, config } });
  expect(created.status).toBe(201);
  const { secret } = await parse(created, MessageBoxIntegrationSecretResponse);

  const enabled = await http(path, 'PATCH', {
    actor: owner,
    body: { expectedRevision: 1, enabled: true, config },
  });
  expect(enabled.status).toBe(200);
  const mapped = await http(path + '/mappings/' + randomUUID(), 'PUT', {
    actor: owner,
    body: { expectedRevision: 2, subject, userId: owner.targetId, enabled: true },
  });
  expect(mapped.status).toBe(200);
  const { integration } = await parse(mapped, MessageBoxIntegrationMappingChangeResponse);
  return {
    id,
    credential: 'mbi1.' + owner.tenantId + '.' + id + '.' + secret,
    revision: integration.revision,
  };
}

function assertion(
  mode: 'cabinet' | 'dialog',
  integration: Integration,
  externalSession: string = randomUUID(),
): string {
  const now = Math.floor(Date.now() / 1_000);
  const header = { alg: 'RS256', kid: 'fixture', typ: 'JWT' };
  const body = {
    iss: config.issuer,
    aud: mode === 'cabinet' ? config.cabinetAudience : config.dialogAudience,
    sub: subject,
    iat: now,
    exp: now + 240,
    ...(mode === 'cabinet'
      ? {
          jti: randomUUID(),
          purpose: 'cabinet',
          integration_generation: integration.revision,
          external_session: externalSession,
        }
      : {}),
  };
  const input = [header, body]
    .map((value) => Buffer.from(JSON.stringify(value)).toString('base64url'))
    .join('.');
  return input + '.' + sign('RSA-SHA256', Buffer.from(input), key.privateKey).toString('base64url');
}

function launchDialog(integration: Integration, subjectId: string): Promise<Response> {
  return http('dialog-embed/launch', 'POST', {
    authorization: 'Integration ' + integration.credential,
    body: { assertion: assertion('dialog', integration), parentOrigin, subjectId },
  });
}

function cabinetAction(
  action: 'launch' | 'revoke',
  integration: Integration,
  session: string,
): Promise<Response> {
  return http('cabinet-sso/' + action, 'POST', {
    authorization: 'Integration ' + integration.credential,
    body: { assertion: assertion('cabinet', integration, session), parentOrigin },
  });
}

function exchange(
  route: 'dialog-embed' | 'cabinet-sso',
  { reference, code }: Grant,
): Promise<Response> {
  return http(route + '/exchange', 'POST', { body: { reference, code } });
}

async function dialogGrant(integration: Integration, owner: Actor): Promise<Grant> {
  const response = await launchDialog(integration, owner.dialogId);
  expect(response.status).toBe(201);
  return parse(response, MessageBoxDialogLaunchResponse);
}

async function cabinetSession(integration: Integration, externalSession: string) {
  const response = await cabinetAction('launch', integration, externalSession);
  expect(response.status).toBe(201);
  const grant = await parse(response, MessageBoxCabinetLaunchResponse);
  const issued = await exchange('cabinet-sso', grant);
  expect(issued.status).toBe(200);
  return parse(issued, MessageBoxCabinetExchangeResponse);
}

describe('MB4-089 owning integration acceptance', () => {
  let a: Integration;
  let b: Integration;

  beforeAll(async () => {
    const raw: unknown = JSON.parse(process.env['MB4089_FIXTURE_JSON'] ?? 'null');
    const parsed = input.safeParse(raw);
    if (!parsed.success) throw new Error('The isolated MB4-089 runtime fixture is required');
    fixture = parsed.data;
    [a, b] = await Promise.all([provision(fixture.a), provision(fixture.b)]);
  }, 15_000);

  afterAll(async () => {
    const path = process.env['MB4089_OBSERVATIONS'];
    if (path) await writeFile(path, JSON.stringify(observations, null, 2) + '\n');
  });

  it('keeps the same mapped subject in two separate cabinet principals and rejects a foreign dialog', async () => {
    const session = randomUUID();
    const [left, right] = await Promise.all([
      cabinetSession(a, session),
      cabinetSession(b, session),
    ]);
    observe(
      'S01 cabinet principals',
      [true, true],
      [
        left.principal.tenantId === fixture.a.tenantId &&
          left.principal.userId === fixture.a.targetId &&
          left.principal.role === 'manager',
        right.principal.tenantId === fixture.b.tenantId &&
          right.principal.userId === fixture.b.targetId &&
          right.principal.role === 'manager',
      ],
    );
    observe(
      'S01 tenant A integration launching tenant B dialog',
      404,
      (await launchDialog(a, fixture.b.dialogId)).status,
    );
  }, 20_000);

  it('consumes a dialog code once through the owning exchange and rejects it at the cabinet exchange', async () => {
    const grant = await dialogGrant(a, fixture.a);
    observe(
      'S02 dialog code at cabinet exchange',
      403,
      (await exchange('cabinet-sso', grant)).status,
    );
    const pair = await Promise.all([
      exchange('dialog-embed', grant),
      exchange('dialog-embed', grant),
    ]);
    observe(
      'S02 simultaneous dialog exchanges',
      [200, 410],
      pair.map((result) => result.status).sort(),
    );
    observe('S02 dialog exchange replay', 410, (await exchange('dialog-embed', grant)).status);
  }, 20_000);

  it('opens only the dialog scope and denies entry to administration even with its ambient cookie', async () => {
    const issued = await exchange('dialog-embed', await dialogGrant(a, fixture.a));
    expect(issued.status).toBe(200);
    const { bearer } = await parse(issued, MessageBoxDialogExchangeResponse);
    const authorization = 'Bearer ' + bearer;
    const snapshot = await http('dialog-embed/snapshot', 'GET', { authorization });
    observe('S03 owning snapshot', 200, snapshot.status);
    const parsed = await parse(snapshot, MessageBoxDialogSnapshotResponse);
    observe(
      'S03 snapshot scope',
      true,
      parsed.subjectId === fixture.a.dialogId && parsed.history.subject_id === fixture.a.dialogId,
    );
    observe(
      'S03 dialog bearer plus admin cookie at integrations',
      403,
      (await http('integrations', 'GET', { actor: fixture.a, authorization })).status,
    );
    observe(
      'S03 dialog bearer at cabinet current',
      403,
      (await http('cabinet-sso/current', 'GET', { authorization })).status,
    );
  }, 20_000);

  it('revokes one cabinet session and keeps the same external session identifier active in the other tenant', async () => {
    const session = randomUUID();
    const [left, right] = await Promise.all([
      cabinetSession(a, session),
      cabinetSession(b, session),
    ]);
    observe('S06 owning cabinet revoke', 200, (await cabinetAction('revoke', a, session)).status);
    const revoked = await http('cabinet-sso/current', 'GET', {
      authorization: 'Bearer ' + left.bearer,
    });
    const active = await http('cabinet-sso/current', 'GET', {
      authorization: 'Bearer ' + right.bearer,
    });
    observe('S06 current after tenant A revoke', [410, 200], [revoked.status, active.status]);
  }, 20_000);

  it('rotates only under its tenant admin, redacts reread, and retires the earlier dialog bearer', async () => {
    const path = 'integrations/' + a.id;
    const issued = await exchange('dialog-embed', await dialogGrant(a, fixture.a));
    expect(issued.status).toBe(200);
    const { bearer } = await parse(issued, MessageBoxDialogExchangeResponse);
    observe(
      'S10 foreign integration read',
      404,
      (await http(path, 'GET', { actor: fixture.b })).status,
    );
    observe(
      'S10 manager administration read',
      403,
      (await http('integrations', 'GET', { actor: fixture.manager })).status,
    );
    const rotation = await http(path + '/rotate', 'POST', {
      actor: fixture.a,
      body: { expectedRevision: a.revision },
    });
    observe('S10 owning token rotation', 201, rotation.status);
    const { secret, integration } = await parse(rotation, MessageBoxIntegrationSecretResponse);
    const reread = await http(path, 'GET', { actor: fixture.a });
    observe('S10 owning reread', 200, reread.status);
    const current = await parse(reread, MessageBoxIntegrationResponse);
    observe(
      'S10 reread revision and secret-free shape',
      true,
      current.revision === integration.revision && !JSON.stringify(current).includes(secret),
    );
    observe(
      'S10 old dialog after rotation',
      403,
      (await http('dialog-embed/snapshot', 'GET', { authorization: 'Bearer ' + bearer })).status,
    );
    observe(
      'S10 old integration launch after rotation',
      403,
      (await launchDialog(a, fixture.a.dialogId)).status,
    );
  }, 20_000);
});
