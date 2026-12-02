import type { AccessFixture } from './access.js';
import { GetContactDetailsUseCase } from '../../src/modules/messaging/application/get-contact-details.use-case.js';
import { ReadContactDetailsOperation } from '../../src/modules/messaging/application/read-contact-details.operation.js';
import { PostgresContactDetailsReader } from '../../src/modules/messaging/infrastructure/persistence/contact-details.query.js';
import { randomUUID } from 'node:crypto';
import { request } from 'node:http';
import {
  openContactsHttpFixture,
  type ContactsHttpFixture,
  type ContactsHttpScenario,
} from './contacts-http.js';

type ContactSeed = Readonly<{
  visible?: boolean;
  kind?: 'contact' | 'conversation';
  phones?: string;
}>;
type Counts = Readonly<{
  subjects: number;
  contacts: number;
  conversations: number;
  responsibilities: number;
  audit: number;
  commandsRelation: string | null;
  intentsRelation: string | null;
}>;
export class ContactDetailsHttpFixture {
  private readonly tenants: string[] = [];
  constructor(readonly http: ContactsHttpFixture) {}
  async seed(role: 'manager' | 'tenant_admin' = 'manager'): Promise<ContactsHttpScenario> {
    const scenario = await this.http.seed({ role, actorOwner: false });
    this.tenants.push(scenario.tenantId);
    return scenario;
  }
  async group(scenario: ContactsHttpScenario, visible: boolean): Promise<string> {
    const groupId = randomUUID();
    const admin = this.http.access.database.admin;
    await admin.query('INSERT INTO access.groups(id,tenant_id,name) VALUES($1,$2,$3)', [
      groupId,
      scenario.tenantId,
      groupId,
    ]);
    if (visible)
      await admin.query(
        'INSERT INTO access.user_groups(id,tenant_id,user_id,group_id) VALUES($1,$2,$3,$4)',
        [randomUUID(), scenario.tenantId, scenario.actorId, groupId],
      );
    return groupId;
  }
  async contact(scenario: ContactsHttpScenario, input: ContactSeed = {}): Promise<string> {
    const id = randomUUID();
    const groupId = await this.group(scenario, input.visible ?? true);
    const kind = input.kind ?? 'contact';
    const admin = this.http.access.database.admin;
    await admin.query(
      'INSERT INTO messaging.subjects(id,tenant_id,kind,display_name,current_group_id,version,assignment_version,dialog_generation) VALUES($1,$2,$3,$4,$5,7,8,9)',
      [id, scenario.tenantId, kind, 'HTTP details ' + id, groupId],
    );
    if (kind === 'contact')
      await admin.query(
        'INSERT INTO messaging.contacts(id,tenant_id,phones) VALUES($1,$2,$3::jsonb)',
        [id, scenario.tenantId, input.phones ?? '[]'],
      );
    return id;
  }
  async conversation(scenario: ContactsHttpScenario, id: string, valid = true): Promise<string> {
    const conversationId = randomUUID();
    await this.http.access.database.admin.query(
      "INSERT INTO messaging.conversations(id,tenant_id,subject_id,account_id,external_id,identity,kind) VALUES($1,$2,$3,$4,$5,$6::jsonb,'channel')",
      [
        conversationId,
        scenario.tenantId,
        id,
        randomUUID(),
        'Opaque-External-AbC',
        JSON.stringify(
          valid
            ? {
                messenger: 'max',
                external_peer_id: 'Peer-AbC',
                username: null,
                phone: '+7',
                extra_sdk_secret: 'MUST_NOT_LEAK',
              }
            : {},
        ),
      ],
    );
    return conversationId;
  }
  async responsibility(
    scenario: ContactsHttpScenario,
    id: string,
    readable: boolean,
  ): Promise<
    Readonly<{ state: 'active'; session_id: string; owner_user_id: string; group_id: string }>
  > {
    const sessionId = randomUUID();
    const groupId = await this.group(scenario, readable);
    await this.http.access.database.admin.query(
      'INSERT INTO messaging.responsibilities(id,tenant_id,subject_id,owner_user_id,group_id) VALUES($1,$2,$3,$4,$5)',
      [sessionId, scenario.tenantId, id, scenario.targetId, groupId],
    );
    return {
      state: 'active' as const,
      session_id: sessionId,
      owner_user_id: scenario.targetId,
      group_id: groupId,
    };
  }
  get(
    scenario: ContactsHttpScenario | undefined,
    id: string,
    headers: Readonly<Record<string, string>> = {},
  ): Promise<Response> {
    return fetch(this.http.endpoint + '/' + id, {
      headers: { ...(scenario ? { cookie: scenario.cookie } : {}), ...headers },
    });
  }
  async changeIdentity(
    scenario: ContactsHttpScenario,
    change: 'user' | 'membership' | 'session',
  ): Promise<void> {
    const admin = this.http.access.database.admin;
    switch (change) {
      case 'user':
        await admin.query('UPDATE identity.users SET enabled=false WHERE tenant_id=$1 AND id=$2', [
          scenario.tenantId,
          scenario.actorId,
        ]);
        return;
      case 'membership':
        await admin.query(
          'UPDATE identity.memberships SET enabled=false WHERE tenant_id=$1 AND user_id=$2',
          [scenario.tenantId, scenario.actorId],
        );
        return;
      case 'session':
        await admin.query(
          'UPDATE identity.local_auth_sessions SET revoked_at=statement_timestamp() WHERE tenant_id=$1 AND user_id=$2',
          [scenario.tenantId, scenario.actorId],
        );
        return;
    }
  }
  async counts(scenario: ContactsHttpScenario): Promise<Counts> {
    const result = await this.http.access.database.admin.query<Counts>(
      `SELECT (SELECT count(*)::int FROM messaging.subjects WHERE tenant_id=$1) AS subjects,
      (SELECT count(*)::int FROM messaging.contacts WHERE tenant_id=$1) AS contacts,
      (SELECT count(*)::int FROM messaging.conversations WHERE tenant_id=$1) AS conversations,
      (SELECT count(*)::int FROM messaging.responsibilities WHERE tenant_id=$1) AS responsibilities,
      (SELECT count(*)::int FROM audit.events WHERE tenant_id=$1) AS audit,
      to_regclass('messaging.dialog_commands')::text AS "commandsRelation",
      to_regclass('messaging.change_intents')::text AS "intentsRelation"`,
      [scenario.tenantId],
    );
    const row = result.rows[0];
    if (!row) throw new Error('Missing scoped details counts');
    return row;
  }
  bodyGet(
    scenario: ContactsHttpScenario,
    id: string,
  ): Promise<Readonly<{ status: number; body: string }>> {
    return new Promise((resolve, reject) => {
      const outgoing = request(
        this.http.endpoint + '/' + id,
        {
          method: 'GET',
          headers: {
            cookie: scenario.cookie,
            'content-type': 'application/json',
            'content-length': '2',
          },
        },
        (response) => {
          let body = '';
          response.setEncoding('utf8');
          response.on('data', (chunk: unknown) => {
            if (typeof chunk !== 'string') reject(new Error('Unexpected HTTP body chunk'));
            else body += chunk;
          });
          response.once('error', reject);
          response.once('end', () => {
            if (response.statusCode === undefined) reject(new Error('Missing status'));
            else resolve({ status: response.statusCode, body });
          });
        },
      );
      outgoing.once('error', reject);
      outgoing.end('{}');
    });
  }
  async close(): Promise<void> {
    await this.http.access.database.admin.query(
      'DELETE FROM messaging.responsibilities WHERE tenant_id=ANY($1::uuid[])',
      [this.tenants],
    );
    await this.http.close();
  }
}
export async function openContactDetailsHttpFixture(): Promise<ContactDetailsHttpFixture> {
  return new ContactDetailsHttpFixture(await openContactsHttpFixture());
}

export function createContactDetailsUseCase(access: AccessFixture): GetContactDetailsUseCase {
  const services = access.services;
  return new GetContactDetailsUseCase(
    services.authentication,
    services.runner,
    new ReadContactDetailsOperation(
      services.facade,
      services.read,
      new PostgresContactDetailsReader(services.runner, services.database, services.read),
    ),
  );
}
