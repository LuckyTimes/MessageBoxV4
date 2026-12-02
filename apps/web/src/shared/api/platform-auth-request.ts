import {
  MessageBoxLocalBootstrapResponse,
  MessageBoxLocalLogoutResponse,
  MessageBoxPlatformLoginRequest,
  MessageBoxPlatformSessionResponse,
} from '@app/contracts';
import { localAuthJson } from './http-client';

export function requestPlatformSession(
  signal: AbortSignal,
): Promise<MessageBoxPlatformSessionResponse> {
  return localAuthJson({
    endpoint: '/v1/platform/auth/session',
    scope: null,
    credentials: { mode: 'local' },
    signal,
    schema: MessageBoxPlatformSessionResponse,
  });
}
export function requestPlatformBootstrap(
  signal: AbortSignal,
): Promise<MessageBoxLocalBootstrapResponse> {
  return localAuthJson({
    endpoint: '/v1/platform/auth/bootstrap',
    scope: null,
    credentials: { mode: 'local' },
    signal,
    schema: MessageBoxLocalBootstrapResponse,
  });
}
export function requestPlatformLogin(
  input: MessageBoxPlatformLoginRequest,
  csrf: string,
  signal: AbortSignal,
): Promise<MessageBoxPlatformSessionResponse> {
  return localAuthJson({
    endpoint: '/v1/platform/auth/login',
    method: 'POST',
    body: MessageBoxPlatformLoginRequest.parse(input),
    scope: null,
    credentials: { mode: 'local', csrf },
    signal,
    schema: MessageBoxPlatformSessionResponse,
  });
}
export function requestPlatformLogout(
  csrf: string,
  signal: AbortSignal,
): Promise<MessageBoxLocalLogoutResponse> {
  return localAuthJson({
    endpoint: '/v1/platform/auth/logout',
    method: 'POST',
    body: {},
    scope: null,
    credentials: { mode: 'local', csrf },
    signal,
    schema: MessageBoxLocalLogoutResponse,
  });
}
