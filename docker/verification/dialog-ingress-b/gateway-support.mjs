import assert from 'node:assert/strict';
import { generateKeyPairSync, randomUUID, sign } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { request } from 'node:https';

export const gateway = 'https://gateway084.test:8443';
export const originA = 'https://parent-a084.test:8443';
export const originB = 'https://parent-b084.test:9443';
export const exchangePath = '/api/v1/dialog-embed/exchange';
const entryMarker = 'id="dialog-entry"';
const cert = await readFile('/tls/fixture.crt');
const pair = generateKeyPairSync('rsa', { modulusLength: 2048 });
const config = {
  name: 'Gateway fixture',
  issuer: 'https://issuer084.test',
  cabinetAudience: 'cabinet084',
  dialogAudience: 'dialog084',
  keys: [{ id: 'gateway', publicKey: pair.publicKey.export({ format: 'pem', type: 'spki' }) }],
  logoutMode: 'backchannel',
};

export function send(method, path, headers = {}, body) {
  return new Promise((resolve, reject) => {
    const req = request(gateway, { method, path, ca: cert, headers, timeout: 4000 }, (res) => {
      const chunks = [];
      res.on('data', (chunk) => chunks.push(chunk));
      res.once('error', reject);
      res.once('end', () =>
        resolve({
          status: res.statusCode,
          headers: res.headers,
          body: Buffer.concat(chunks).toString(),
        }),
      );
    });
    req.once('error', reject);
    req.once('timeout', () => req.destroy(new Error('HTTPS request exceeded deadline')));
    req.end(body);
  });
}

export const entry = (launch) => '/embed/launch?code=' + launch.code;

export function responseIs(response, status, origin, withDocument = false) {
  assert.equal(response.status, status, 'public HTTP status');
  assert.equal(response.headers['cache-control'], 'no-store');
  assert.equal(response.headers['referrer-policy'], 'no-referrer');
  assert.equal(
    response.headers['content-security-policy'],
    'frame-ancestors ' + (origin ?? "'none'"),
  );
  assert.equal(response.headers['x-frame-options'], origin ? undefined : 'DENY');
  assert.equal(response.headers['x-dialog-parent-origin'], undefined);
  assert.equal(response.body.includes(entryMarker), withDocument);
}

export async function seed(f, parentOrigin) {
  const owner = await f.seed();
  const group = randomUUID(),
    subjectId = randomUUID(),
    id = randomUUID(),
    mappingId = randomUUID();
  const localConfig = { ...config, origins: [parentOrigin] };
  await f.admin.query("INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,'Gateway084')", [
    group,
    owner.tenantId,
  ]);
  await f.admin.query(
    'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
    [randomUUID(), owner.tenantId, owner.targetId, group],
  );
  await f.admin.query(
    "INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id,dialog_generation) VALUES($1,$2,'contact','Gateway084',$3,1)",
    [subjectId, owner.tenantId, group],
  );
  await f.admin.query("INSERT INTO messaging.contacts(id,tenant_id,phones) VALUES($1,$2,'[]')", [
    subjectId,
    owner.tenantId,
  ]);
  const created = await f.http(owner, 'POST', 'integrations', { id, config: localConfig });
  assert.equal(created.status, 201);
  assert.equal(
    (
      await f.http(owner, 'PATCH', 'integrations/' + id, {
        expectedRevision: 1,
        enabled: true,
        config: localConfig,
      })
    ).status,
    200,
  );
  const mapped = await f.http(owner, 'PUT', 'integrations/' + id + '/mappings/' + mappingId, {
    expectedRevision: 2,
    subject: 'opaque084',
    userId: owner.targetId,
    enabled: true,
  });
  assert.equal(mapped.status, 200);
  return {
    owner,
    id,
    mappingId,
    subjectId,
    parentOrigin,
    config: localConfig,
    revision: mapped.body.integration.revision,
    authorization: 'Integration mbi1.' + owner.tenantId + '.' + id + '.' + created.body.secret,
    secret: created.body.secret,
  };
}

export async function launch(f, integration, purpose = 'dialog') {
  const now = Math.floor(Date.now() / 1000);
  const claims = {
    iss: config.issuer,
    aud: purpose === 'cabinet' ? config.cabinetAudience : config.dialogAudience,
    sub: 'opaque084',
    iat: now,
    exp: now + 240,
    ...(purpose === 'cabinet'
      ? {
          purpose,
          jti: randomUUID(),
          external_session: randomUUID(),
          integration_generation: integration.revision,
        }
      : {}),
  };
  const header = Buffer.from(JSON.stringify({ alg: 'RS256', kid: 'gateway', typ: 'JWT' })).toString(
    'base64url',
  );
  const data = header + '.' + Buffer.from(JSON.stringify(claims)).toString('base64url');
  const assertion =
    data + '.' + sign('RSA-SHA256', Buffer.from(data), pair.privateKey).toString('base64url');
  const response = await f.http(
    null,
    'POST',
    purpose === 'cabinet' ? 'cabinet-sso/launch' : 'dialog-embed/launch',
    {
      assertion,
      parentOrigin: integration.parentOrigin,
      ...(purpose === 'dialog' ? { subjectId: integration.subjectId } : {}),
    },
    { authorization: integration.authorization },
  );
  assert.equal(response.status, 201);
  return { ...response.body, assertion };
}

export async function stored(f, launch) {
  const { rows } = await f.admin.query(
    'SELECT md5(row_to_json(l)::text) AS digest, token_hash IS NOT NULL AS bearer, payload FROM integrations.dialog_launches l WHERE id=$1',
    [launch.reference],
  );
  assert.equal(rows.length, 1);
  const { digest, bearer, payload } = rows[0];
  return { digest, bearer, consumed: payload.consumed, expiresAt: payload.expiresAt };
}
