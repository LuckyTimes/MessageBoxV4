import { randomUUID } from 'node:crypto';
import { request } from 'node:http';
import { MessageBoxTenantAdminOverviewResponse, MessageBoxGroupResponse } from '@app/contracts';
import { TenantAdminFixture } from './tenant-admin.js';
import {
  TenantAuditHttp,
  tenantAuditOrigin,
  type TenantAuditSubject,
} from './tenant-admin-http.js';

export type OverviewScenario = Readonly<{
  subject: TenantAuditSubject;
  groupId: string | null;
}>;

/** SQL below seeds explicitly labelled initial synthetic state, not028 mutation evidence. */
export class TenantAdminOverviewFixture {
  readonly events: TenantAdminFixture;
  constructor(readonly http: TenantAuditHttp) {
    this.events = new TenantAdminFixture(http);
  }
  async seed(owner = true, withGroup = true): Promise<OverviewScenario> {
    const subject = await this.http.seed('tenant_admin', owner);
    const admin = this.http.access.database.admin;
    await admin.query(
      "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'inherit',11)",
      [randomUUID(), subject.tenantId, subject.targetId],
    );
    await admin.query(
      'UPDATE access.user_send_policies SET config_version=7 WHERE tenant_id=$1 AND user_id=$2',
      [subject.tenantId, subject.actorId],
    );
    await admin.query(
      'UPDATE access.authority_revisions SET access_revision=13 WHERE tenant_id=$1',
      [subject.tenantId],
    );
    await admin.query(
      'UPDATE identity.memberships SET config_version=9007199254740993 WHERE tenant_id=$1 AND user_id=$2',
      [subject.tenantId, subject.targetId],
    );
    const groupId = withGroup ? await this.group(subject) : null;
    return { subject, groupId };
  }
  private async group(subject: TenantAuditSubject): Promise<string> {
    const groupId = randomUUID();
    await this.http.access.database.admin.query(
      "INSERT INTO access.groups(id,tenant_id,name,config_version) VALUES($1,$2,'Own group',3)",
      [groupId, subject.tenantId],
    );
    await this.http.access.database.admin.query(
      'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4),($5,$2,$6,$4)',
      [randomUUID(), subject.tenantId, subject.actorId, groupId, randomUUID(), subject.targetId],
    );
    return groupId;
  }
  async read(
    subject?: TenantAuditSubject,
    query = '',
    headers: Record<string, string> = {},
  ): Promise<Response> {
    const response = await fetch(this.http.origin + '/api/v1/tenant-admin/overview' + query, {
      headers: { ...(subject === undefined ? {} : { cookie: subject.cookie }), ...headers },
    });
    return this.http.track(response);
  }
  async page(
    subject: TenantAuditSubject,
    query = '',
  ): Promise<MessageBoxTenantAdminOverviewResponse> {
    const response = await this.read(subject, query);
    if (response.status !== 200)
      throw new Error('Real overview failed: ' + String(response.status));
    return MessageBoxTenantAdminOverviewResponse.parse(await response.json());
  }
  async removeTargetPolicy(subject: TenantAuditSubject): Promise<void> {
    await this.http.access.database.admin.query(
      'DELETE FROM access.user_groups WHERE tenant_id=$1 AND user_id=$2',
      [subject.tenantId, subject.targetId],
    );
    await this.http.access.database.admin.query(
      'DELETE FROM access.user_send_policies WHERE tenant_id=$1 AND user_id=$2',
      [subject.tenantId, subject.targetId],
    );
  }
  async storedHash(subject: TenantAuditSubject): Promise<string> {
    const result = await this.http.access.database.admin.query<{ encoded_hash: string }>(
      'SELECT encoded_hash FROM identity.password_credentials WHERE tenant_id=$1 AND user_id=$2',
      [subject.tenantId, subject.actorId],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Missing initial synthetic credential');
    return row.encoded_hash;
  }
  async createAndRenameGroup(subject: TenantAuditSubject): Promise<MessageBoxGroupResponse> {
    const headers = {
      'content-type': 'application/json',
      origin: tenantAuditOrigin,
      cookie: subject.cookie,
      'x-csrf-token': subject.csrf,
    };
    const created = await fetch(this.http.origin + '/api/v1/groups', {
      method: 'POST',
      headers,
      body: JSON.stringify({ name: 'Created for overview' }),
    });
    if (created.status !== 201) throw new Error('Actual028 group create failed');
    const group = MessageBoxGroupResponse.parse(await created.json());
    const renamed = await fetch(this.http.origin + '/api/v1/groups/' + group.id, {
      method: 'PATCH',
      headers,
      body: JSON.stringify({ name: 'Renamed for overview', expectedVersion: group.configVersion }),
    });
    if (renamed.status !== 200) throw new Error('Actual028 group rename failed');
    return MessageBoxGroupResponse.parse(await renamed.json());
  }
  async editTarget(subject: TenantAuditSubject): Promise<void> {
    const response = await fetch(this.http.origin + '/api/v1/memberships/' + subject.targetId, {
      method: 'PATCH',
      headers: {
        'content-type': 'application/json',
        origin: tenantAuditOrigin,
        cookie: subject.cookie,
        'x-csrf-token': subject.csrf,
      },
      body: JSON.stringify({
        expectedConfigVersion: '9007199254740993',
        name: 'Edited for overview',
      }),
    });
    if (response.status !== 200) throw new Error('Actual025 employee edit failed');
  }
  async state(subject: TenantAuditSubject): Promise<unknown> {
    const result = await this.http.access.database.admin.query(
      'SELECT (SELECT jsonb_agg(jsonb_build_array(user_id,config_version::text,auth_revision::text,membership_revision::text) ORDER BY user_id) FROM identity.memberships WHERE tenant_id=$1) AS identity_versions,(SELECT jsonb_agg(jsonb_build_array(user_id,config_version,mode) ORDER BY user_id) FROM access.user_send_policies WHERE tenant_id=$1) AS policies,(SELECT jsonb_agg(jsonb_build_array(id,config_version) ORDER BY id) FROM access.groups WHERE tenant_id=$1) AS groups,(SELECT access_revision FROM access.authority_revisions WHERE tenant_id=$1)::text AS revision,(SELECT count(*) FROM identity.change_intents WHERE tenant_id=$1)::text AS identity_intents,(SELECT count(*) FROM access.change_intents WHERE tenant_id=$1)::text AS access_intents,(SELECT count(*) FROM audit.events WHERE tenant_id=$1)::text AS audit',
      [subject.tenantId],
    );
    const row: unknown = result.rows[0];
    if (row === undefined) throw new Error('Missing own fixture observation');
    return row;
  }
  body(subject: TenantAuditSubject): Promise<Readonly<{ status: number; body: string }>> {
    const payload = '{"tenantId":"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb"}';
    return new Promise((resolve, reject) => {
      const outgoing = request(
        this.http.origin + '/api/v1/tenant-admin/overview',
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
  requiredBoundary(value: string | null | undefined): string {
    if (typeof value !== 'string') throw new Error('Missing actual directory boundary');
    return value;
  }
  async close(): Promise<void> {
    await this.events.close();
  }
}
