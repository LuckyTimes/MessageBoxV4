import { request } from 'node:http';
import { createCipheriv, createDecipheriv, randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';
import {
  MessageBoxTenantAuditResponse,
  MessageBoxLocalBootstrapResponse,
  MessageBoxPlatformSessionResponse,
} from '@app/contracts';
import type { AuditAction } from '../../src/modules/audit/domain/audit-event.js';
import { administrativeAuditActions } from '../../src/modules/audit/application/audit-read.facade.js';
import { RecordEventUseCase } from '../../src/modules/audit/application/record-event.js';
import { DrizzleAuditRepository } from '../../src/modules/audit/infrastructure/persistence/drizzle-audit.repository.js';
import { PasswordCodecAdapter } from '../../src/modules/identity/infrastructure/password-codec.adapter.js';
import {
  TenantAuditHttp,
  tenantAuditOrigin,
  type TenantAuditSubject,
} from './tenant-admin-http.js';

const purpose = Buffer.from('tenant-admin-audit-v1', 'utf8');
const time = '2026-01-01T00:00:00.000001Z';
const tokenTimes = z.looseObject({ issuedAt: z.int(), expiresAt: z.int() });

export class TenantAdminFixture {
  private readonly platformIds: string[] = [];
  constructor(readonly http: TenantAuditHttp) {}
  async record(
    subject: TenantAuditSubject,
    action: AuditAction = 'admin.change',
    newer = false,
    anonymous = false,
  ): Promise<string> {
    const event = {
      schemaVersion: 1,
      id: randomUUID(),
      tenantId: subject.tenantId,
      actorId: anonymous ? null : subject.actorId,
      entityId: anonymous ? null : randomUUID(),
      correlationId: randomUUID(),
      occurredAt: newer ? '2026-01-01T00:00:00.999999Z' : time,
      action,
      level: 'info',
      outcome: 'completed',
      reason: 'none',
    } as const;
    const producer = new RecordEventUseCase(
      this.http.access.services.runner,
      new DrizzleAuditRepository(this.http.access.services.database),
    );
    const input = Object.assign({}, event, {
      nested: { password: 'tenant-audit-secret-marker', message: 'tenant-audit-body-marker' },
    });
    const outcome = await this.http.access.run(rawCredential(subject), 'shared', (scope) =>
      producer.execute(scope, { tenantId: subject.tenantId, actorId: subject.actorId }, input),
    );
    if (outcome !== 'staged') throw new Error('Real022 append failed: ' + outcome);
    return event.id;
  }
  async events(subject: TenantAuditSubject, count: number): Promise<readonly string[]> {
    const ids: string[] = [];
    for (let i = 0; i < count; i += 1) ids.push(await this.record(subject));
    return ids.sort().reverse();
  }
  async closedCatalog(subject: TenantAuditSubject): Promise<readonly string[]> {
    for (const action of administrativeAuditActions) await this.record(subject, action);
    for (const action of [
      'message.read',
      'contact.create',
      'send.stage',
      'revoke.stage',
      'migration.stage',
    ] as const)
      await this.record(subject, action, true);
    return [...administrativeAuditActions].sort();
  }
  async page(subject: TenantAuditSubject, query = ''): Promise<MessageBoxTenantAuditResponse> {
    const response = await this.http.list(subject, query);
    if (response.status !== 200)
      throw new Error('Actual audit page failed: ' + String(response.status));
    return MessageBoxTenantAuditResponse.parse(await response.json());
  }
  body(subject: TenantAuditSubject): Promise<Readonly<{ status: number; body: string }>> {
    const payload = '{"tenantId":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"}';
    return new Promise((resolve, reject) => {
      const outgoing = request(
        this.http.origin + '/api/v1/tenant-admin/events',
        {
          method: 'GET',
          headers: {
            cookie: subject.cookie,
            'content-type': 'application/json',
            'content-length': Buffer.byteLength(payload),
          },
        },
        (response) => {
          let body = '';
          response.setEncoding('utf8');
          response.on('data', (chunk: unknown) => {
            if (typeof chunk !== 'string') reject(new Error('Invalid HTTP body chunk'));
            else body += chunk;
          });
          response.once('error', reject);
          response.once('end', () => {
            if (response.statusCode === undefined) reject(new Error('Missing HTTP status'));
            else resolve({ status: response.statusCode, body });
          });
        },
      );
      outgoing.once('error', reject);
      outgoing.end(payload);
    });
  }
  async cursor(subject: TenantAuditSubject): Promise<string> {
    await this.events(subject, 2);
    const first = await this.page(subject, '?limit=1');
    if (first.nextCursor === null) throw new Error('Expected actual first-page cursor');
    return first.nextCursor;
  }
  async secondActor(subject: TenantAuditSubject): Promise<TenantAuditSubject> {
    await this.http.access.database.admin.query(
      "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'selected',1)",
      [randomUUID(), subject.tenantId, subject.targetId],
    );
    return this.http.login(subject, subject.targetId);
  }
  async corrupt(subject: TenantAuditSubject): Promise<void> {
    const id = await this.record(subject);
    await this.http.access.database.admin.query(
      'UPDATE audit.events SET reason=$3 WHERE tenant_id=$1 AND id=$2',
      [subject.tenantId, id, 'tenant-audit-secret-marker'],
    );
  }
  async changeAccessRevision(subject: TenantAuditSubject): Promise<void> {
    await this.http.access.run(rawCredential(subject), 'exclusive', async () => {
      await this.http.access.database.admin.query(
        'UPDATE access.authority_revisions SET access_revision=access_revision+1 WHERE tenant_id=$1',
        [subject.tenantId],
      );
    });
  }
  async state(subject: TenantAuditSubject): Promise<unknown> {
    const result = await this.http.access.database.admin.query(
      'SELECT (SELECT count(*)::int FROM audit.events WHERE tenant_id=$1) AS audit, (SELECT count(*)::int FROM identity.change_intents WHERE tenant_id=$1) AS identity_intents, (SELECT count(*)::int FROM access.change_intents WHERE tenant_id=$1) AS access_intents, (SELECT access_revision FROM access.authority_revisions WHERE tenant_id=$1)::text AS access_revision, (SELECT config_version FROM identity.memberships WHERE tenant_id=$1 AND user_id=$2)::text AS identity_version, (SELECT config_version FROM access.user_send_policies WHERE tenant_id=$1 AND user_id=$2)::text AS access_version',
      [subject.tenantId, subject.actorId],
    );
    const row: unknown = result.rows[0];
    if (row === undefined) throw new Error('Missing tenant fixture state');
    return row;
  }
  async deny(subject: TenantAuditSubject, kind: 'blocked' | 'revoked' | 'inactive'): Promise<void> {
    const queries = {
      blocked: 'UPDATE identity.users SET enabled=false WHERE tenant_id=$1 AND id=$2',
      revoked:
        'UPDATE identity.memberships SET enabled=false,membership_revision=membership_revision+1 WHERE tenant_id=$1 AND user_id=$2',
      inactive:
        "UPDATE workspaces.workspaces SET state='suspended',lifecycle_revision=lifecycle_revision+1 WHERE id=$1 AND $2::uuid IS NOT NULL",
    };
    await this.http.access.database.admin.query(queries[kind], [subject.tenantId, subject.actorId]);
  }
  tamper(token: string): string {
    const parts = token.split('.');
    const text = parts[3];
    if (text === undefined) throw new Error('Missing cursor authentication tag');
    const tag = Buffer.from(text, 'base64url');
    const first = tag[0];
    if (first === undefined) throw new Error('Empty cursor authentication tag');
    tag[0] = first ^ 1;
    parts[3] = tag.toString('base64url');
    return parts.join('.');
  }
  rewriteCursor(token: string, seconds = 0): string {
    const [version, ivText, cipherText, tagText] = token.split('.');
    if (version !== 'ta1' || !ivText || !cipherText || !tagText) throw new Error('Bad test token');
    const key = Buffer.from(this.http.key, 'base64url');
    const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivText, 'base64url'), {
      authTagLength: 16,
    });
    decipher.setAAD(purpose);
    decipher.setAuthTag(Buffer.from(tagText, 'base64url'));
    const clear = Buffer.concat([
      decipher.update(Buffer.from(cipherText, 'base64url')),
      decipher.final(),
    ]);
    const decoded: unknown = JSON.parse(clear.toString('utf8'));
    const payload = tokenTimes.parse(decoded);
    return this.encrypt(
      { ...payload, issuedAt: payload.issuedAt + seconds, expiresAt: payload.expiresAt + seconds },
      key,
    );
  }
  private encrypt(payload: unknown, key: Buffer): string {
    const iv = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', key, iv, { authTagLength: 16 });
    cipher.setAAD(purpose);
    const bytes = Buffer.concat([cipher.update(JSON.stringify(payload), 'utf8'), cipher.final()]);
    return [
      'ta1',
      iv.toString('base64url'),
      bytes.toString('base64url'),
      cipher.getAuthTag().toString('base64url'),
    ].join('.');
  }
  async platformCookie(): Promise<string> {
    const id = randomUUID();
    const password = 'synthetic-platform-audit-password';
    const hash = await new PasswordCodecAdapter().hash(password);
    this.platformIds.push(id);
    const admin = this.http.access.database.admin;
    await admin.query(
      "INSERT INTO identity.platform_principals(id,email,name,enabled,credential_revision,auth_revision) VALUES($1,$2,'Synthetic audit platform operator',true,1,1)",
      [id, id + '@example.invalid'],
    );
    await admin.query(
      'INSERT INTO identity.platform_credentials(principal_id,encoded_hash) VALUES($1,$2)',
      [id, hash],
    );
    await admin.query(
      "INSERT INTO identity.platform_grants(principal_id,role,enabled,grant_revision) VALUES($1,'platform_admin',true,1)",
      [id],
    );
    return this.loginPlatform(id + '@example.invalid', password);
  }
  private async loginPlatform(email: string, password: string): Promise<string> {
    const endpoint = this.http.origin + '/api/v1/platform/auth/';
    const boot = await fetch(endpoint + 'bootstrap');
    const bootstrap = MessageBoxLocalBootstrapResponse.parse(await boot.json());
    const response = await fetch(endpoint + 'login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: tenantAuditOrigin,
        cookie: this.http.bootstrapCookie(boot, 'mb_platform_bootstrap'),
        'x-csrf-token': bootstrap.csrfToken,
      },
      body: JSON.stringify({ email, password }),
    });
    if (response.status !== 200) throw new Error('Real platform login failed');
    const principal = MessageBoxPlatformSessionResponse.parse(await response.json());
    if (principal.state !== 'authenticated') throw new Error('No real platform principal');
    return uniqueCookie(response, 'mb_platform_session');
  }
  async close(): Promise<void> {
    for (const table of [
      'platform_auth_sessions',
      'platform_grants',
      'platform_credentials',
      'platform_principals',
    ]) {
      const key = table === 'platform_principals' ? 'id' : 'principal_id';
      await this.http.access.database.admin.query(
        'DELETE FROM identity.' + table + ' WHERE ' + key + '=ANY($1::uuid[])',
        [this.platformIds],
      );
    }
    await this.http.close();
  }
  async race(
    subject: TenantAuditSubject,
  ): Promise<Readonly<{ snapshot: number; mutation: number; current: number }>> {
    await this.record(subject);
    await this.http.arm(subject.tenantId);
    const held = this.http.signal('read-held');
    const read = this.http.list(subject);
    await held;
    const blocked = this.http.signal('blocked');
    const mutation = this.http.patch(subject, { role: 'manager' });
    try {
      await blocked;
    } finally {
      this.http.release();
    }
    const old = await read;
    const changed = await mutation;
    const current = await this.http.list(subject);
    return { snapshot: old.status, mutation: changed.status, current: current.status };
  }
}

function rawCredential(subject: TenantAuditSubject): TenantAuditSubject {
  if (!subject.cookie.startsWith('mb_session=')) throw new Error('Missing actual session cookie');
  return { ...subject, cookie: subject.cookie.slice('mb_session='.length) };
}

function uniqueCookie(response: Response, name: string): string {
  const values = response.headers.getSetCookie().filter((value) => value.startsWith(name + '='));
  const value = values[0]?.split(';')[0];
  if (!value || values.length !== 1) throw new Error('Missing unique platform cookie');
  return value;
}
