import { randomUUID } from 'node:crypto';
import { request } from 'node:http';
import { MessageBoxLocalBootstrapResponse, MessageBoxLocalSessionResponse } from '@app/contracts';
import { ContactDetailsHttpFixture } from './contact-details-http.js';
import { openContactsHttpFixture, type ContactsHttpScenario } from './contacts-http.js';

function sessionCookie(response: Response, name: string): string {
  const cookies = response.headers.getSetCookie().filter((item) => item.startsWith(name + '='));
  const value = cookies[0]?.split(';')[0];
  if (!value || cookies.length !== 1) throw new Error('Missing unique session cookie');
  return value;
}
export class DialogListHttpFixture extends ContactDetailsHttpFixture {
  list(
    scenario: ContactsHttpScenario | undefined,
    query = '',
    headers: Readonly<Record<string, string>> = {},
  ): Promise<Response> {
    return fetch(this.http.origin + '/api/v1/subjects' + query, {
      headers: { ...(scenario ? { cookie: scenario.cookie } : {}), ...headers },
    });
  }
  async seedRole(
    role: 'manager' | 'supervisor' | 'tenant_admin' | 'owner',
  ): Promise<ContactsHttpScenario> {
    const scenario = await this.seed(role === 'owner' ? 'tenant_admin' : 'manager');
    await this.http.access.database.admin.query(
      'UPDATE identity.memberships SET role=$3,has_owner_grant=$4 WHERE tenant_id=$1 AND user_id=$2',
      [
        scenario.tenantId,
        scenario.actorId,
        role === 'owner' ? 'tenant_admin' : role,
        role === 'owner',
      ],
    );
    return scenario;
  }
  async targetCookie(scenario: ContactsHttpScenario): Promise<string> {
    await this.http.access.database.admin.query(
      "INSERT INTO access.user_send_policies(id,tenant_id,user_id,mode,config_version) VALUES($1,$2,$3,'selected',1)",
      [randomUUID(), scenario.tenantId, scenario.targetId],
    );
    const bootstrap = await fetch(this.http.origin + '/api/v1/auth/bootstrap');
    const anonymous = MessageBoxLocalBootstrapResponse.parse(await bootstrap.json());
    const response = await fetch(this.http.origin + '/api/v1/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://contacts.example.invalid',
        cookie: sessionCookie(bootstrap, 'mb_auth_bootstrap'),
        'x-csrf-token': anonymous.csrfToken,
      },
      body: JSON.stringify({
        tenantId: scenario.tenantId,
        email: scenario.targetId + '@example.invalid',
        password: 'synthetic-access-password',
      }),
    });
    if (response.status !== 200) throw new Error('Target actor login failed');
    const session = MessageBoxLocalSessionResponse.parse(await response.json());
    if (session.state !== 'authenticated') throw new Error('Target actor not authenticated');
    return sessionCookie(response, 'mb_session');
  }
  bodyList(scenario: ContactsHttpScenario): Promise<Readonly<{ status: number; body: string }>> {
    return new Promise((resolve, reject) => {
      const outgoing = request(
        this.http.origin + '/api/v1/subjects',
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
            if (typeof chunk !== 'string') reject(new Error('Unexpected body chunk'));
            else body += chunk;
          });
          response.once('error', reject);
          response.once('end', () => {
            if (response.statusCode === undefined) reject(new Error('Missing response status'));
            else resolve({ status: response.statusCode, body });
          });
        },
      );
      outgoing.once('error', reject);
      outgoing.end('{}');
    });
  }
}
export async function openDialogListHttpFixture(): Promise<DialogListHttpFixture> {
  return new DialogListHttpFixture(await openContactsHttpFixture());
}
