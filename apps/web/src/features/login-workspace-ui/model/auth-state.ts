import type { MessageBoxLocalLoginRequest, MessageBoxLocalSessionResponse } from '@app/contracts';
import { HttpFailure } from '#shared/api';

export type AuthenticatedLocalSession = Extract<
  MessageBoxLocalSessionResponse,
  { state: 'authenticated' }
>;
export type AuthPhase =
  'restoring' | 'signed-out' | 'submitting' | 'ready' | 'closing' | 'uncertain' | 'error';
export interface LoginWorkspaceState {
  readonly phase: AuthPhase;
  readonly session: AuthenticatedLocalSession | null;
  readonly message: string | null;
  readonly revocation: 'none' | 'confirmed' | 'unconfirmed';
  readonly canLogout: boolean;
}
export interface LoginWorkspaceCallbacks {
  readonly onAuthenticated: (session: AuthenticatedLocalSession) => void;
  readonly onClose: () => void;
}
export interface LoginWorkspaceModel {
  readonly state: LoginWorkspaceState;
  readonly onLogin: (input: MessageBoxLocalLoginRequest) => void;
  readonly onClose: () => void;
  readonly onCheckSession: () => void;
}
export interface AuthDisposal {
  readonly uncertain: boolean;
  readonly closeRequested: boolean;
  readonly completion: Promise<void> | null;
}
export function authFailureMessage(error: unknown): string {
  if (!(error instanceof HttpFailure)) return 'Не удалось выполнить запрос.';
  if (error.code === 'RATE_LIMITED') return 'Слишком много попыток. Попробуйте позднее.';
  if (error.status === 401 || error.status === 403)
    return 'Вход недоступен. Проверьте организацию и учётные данные.';
  if (error.status === 503) return 'Сервис временно недоступен.';
  if (error.kind === 'network') return 'Не удалось получить ответ сервера.';
  return 'Не удалось выполнить запрос.';
}
export function authMayHaveCommitted(error: unknown): boolean {
  if (!(error instanceof HttpFailure)) return true;
  return (
    error.code === 'COMMAND_OUTCOME_UNKNOWN' ||
    error.kind === 'network' ||
    error.kind === 'protocol' ||
    (error.status ?? 0) >= 500
  );
}
