import type { MessageBoxLocalLoginRequest } from '@app/contracts';

export interface LocalAuthReadOptions {
  readonly signal: AbortSignal;
}
export interface LocalAuthLoginOptions extends LocalAuthReadOptions {
  readonly input: MessageBoxLocalLoginRequest;
  readonly csrfToken: string;
}
export interface LocalAuthLogoutOptions extends LocalAuthReadOptions {
  readonly csrfToken: string;
}
