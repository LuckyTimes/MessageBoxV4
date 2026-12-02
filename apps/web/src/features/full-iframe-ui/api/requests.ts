import {
  MessageBoxCabinetExchangeRequest,
  MessageBoxCabinetRevokeResponse,
  MessageBoxCurrentAccessResponse,
} from '@app/contracts';
import { requestCabinetSsoExchange, requestJson } from '#shared/api';
import type { AccessScope } from '#shared/api';
import type { MessageBoxCabinetExchangeResponse } from '@app/contracts';
import type { z } from 'zod';

type CabinetExchange = z.infer<typeof MessageBoxCabinetExchangeResponse>;
interface CabinetRequests {
  current: (signal: AbortSignal) => Promise<MessageBoxCurrentAccessResponse>;
  logout: (scope: AccessScope) => Promise<z.infer<typeof MessageBoxCabinetRevokeResponse>>;
}

export type CabinetPrincipal = Readonly<CabinetExchange['principal']>;

export function takeCabinetLaunch(input: unknown): MessageBoxCabinetExchangeRequest | null {
  const url = new URL(window.location.href);
  const fragment = new URLSearchParams(url.hash.slice(1));
  const codes = fragment.getAll('code');
  const hadQueryCode = url.searchParams.has('code');

  if (codes.length || hadQueryCode) {
    if (hadQueryCode) url.searchParams.delete('code');
    if (codes.length) {
      fragment.delete('code');
      url.hash = fragment.toString();
    }
    window.history.replaceState(window.history.state, '', url);
  }

  const launch = MessageBoxCabinetExchangeRequest.safeParse(input);
  if (!launch.success || hadQueryCode || codes.length !== 1 || launch.data.code !== codes[0])
    return null;
  return launch.data;
}

export function exchangeCabinet(
  input: MessageBoxCabinetExchangeRequest,
  scope: AccessScope,
): Promise<CabinetExchange> {
  return requestCabinetSsoExchange({ scope, input });
}

export function createCabinetRequests(bearer: string, scope: AccessScope): CabinetRequests {
  const credentials = { mode: 'bearer', token: bearer } as const;
  const baseUrl = new URL('/api', window.location.origin).href;
  return {
    current: (signal: AbortSignal) =>
      requestJson({
        endpoint: '/v1/cabinet-sso/current',
        credentials,
        scope,
        signal,
        baseUrl,
        schema: MessageBoxCurrentAccessResponse,
      }),
    logout: (logoutScope: AccessScope) =>
      requestJson({
        endpoint: '/v1/cabinet-sso/logout',
        method: 'POST',
        credentials,
        scope: logoutScope,
        baseUrl,
        schema: MessageBoxCabinetRevokeResponse,
      }),
  };
}
