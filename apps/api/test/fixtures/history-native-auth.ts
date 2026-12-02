import { createHash } from 'node:crypto';
import { MessageBoxLocalBootstrapResponse, MessageBoxLocalSessionResponse } from '@app/contracts';
import type { AccessScenario } from './access.js';
import type { PolicyScenario } from './user-group-policy.js';
import { uniqueCookie, successfulJson } from './user-policy-http-response.js';
import type { HistoryNativeClient } from './history-native-client.js';
export class HistoryNativeAuth {
  readonly hashes = new Set<string>();
  constructor(private readonly client: HistoryNativeClient) {}
  async login(s: PolicyScenario): Promise<PolicyScenario> {
    const bootstrap = await fetch(this.client.base + '/api/v1/auth/bootstrap');
    const cookie = uniqueCookie(bootstrap, 'mb_auth_bootstrap');
    this.hashes.add(
      createHash('sha256').update(cookie.slice('mb_auth_bootstrap='.length), 'ascii').digest('hex'),
    );
    const anonymous = MessageBoxLocalBootstrapResponse.parse(
      await successfulJson(bootstrap, 'NATIVE_BOOTSTRAP'),
    );
    const response = await fetch(this.client.base + '/api/v1/auth/login', {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        origin: 'https://user-policy.example.invalid',
        cookie,
        'x-csrf-token': anonymous.csrfToken,
      },
      body: JSON.stringify({
        tenantId: s.tenantId,
        email: s.actorId + '@example.invalid',
        password: 'synthetic-access-password',
      }),
      signal: AbortSignal.timeout(15000),
    });
    const result = MessageBoxLocalSessionResponse.parse(
      await successfulJson(response, 'NATIVE_LOGIN'),
    );
    if (
      result.state !== 'authenticated' ||
      result.principal.tenantId !== s.tenantId ||
      result.principal.userId !== s.actorId
    )
      throw new Error('Native authenticated identity mismatch');
    return {
      ...s,
      cookie: uniqueCookie(response, 'mb_session'),
      csrf: result.csrfToken,
      sessionId: result.principal.sessionId,
      membershipId: result.principal.membershipId,
    };
  }
  headers(s: AccessScenario): Record<string, string> {
    return { cookie: s.cookie };
  }
}
