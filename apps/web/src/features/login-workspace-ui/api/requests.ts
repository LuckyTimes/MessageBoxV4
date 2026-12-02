import type {
  MessageBoxLocalBootstrapResponse,
  MessageBoxLocalLoginRequest,
  MessageBoxLocalLogoutResponse,
  MessageBoxLocalSessionResponse,
} from '@app/contracts';
import {
  requestLocalBootstrap,
  requestLocalLogin,
  requestLocalLogout,
  requestLocalSession,
} from '#shared/api';

export interface LocalAuthRequests {
  session(signal: AbortSignal): Promise<MessageBoxLocalSessionResponse>;
  bootstrap(signal: AbortSignal): Promise<MessageBoxLocalBootstrapResponse>;
  login(
    input: MessageBoxLocalLoginRequest,
    csrfToken: string,
    signal: AbortSignal,
  ): Promise<MessageBoxLocalSessionResponse>;
  logout(csrfToken: string, signal: AbortSignal): Promise<MessageBoxLocalLogoutResponse>;
}
export const localAuthRequests: LocalAuthRequests = {
  session: (signal) => requestLocalSession({ signal }),
  bootstrap: (signal) => requestLocalBootstrap({ signal }),
  login: (input, csrfToken, signal) => requestLocalLogin({ input, csrfToken, signal }),
  logout: (csrfToken, signal) => requestLocalLogout({ csrfToken, signal }),
};
