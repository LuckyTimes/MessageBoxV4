import { TelegramCompanySettingsResponse } from '@app/contracts';
import type { PatchTelegramCompanySettingsRequest } from '@app/contracts';
import { HttpFailure, requestJson } from '#shared/api';
import type { AccountsAccess } from './requests';

const endpoint = '/v1/settings/telegram-app';

function options({ scope, session }: AccountsAccess, signal: AbortSignal) {
  return {
    scope,
    signal,
    credentials: { mode: 'local', csrf: session.csrfToken } as const,
    endpoint,
    schema: TelegramCompanySettingsResponse,
  };
}

export function readTelegramCompanySettings(
  access: AccountsAccess,
  signal: AbortSignal,
): Promise<TelegramCompanySettingsResponse> {
  return requestJson(options(access, signal));
}

export async function saveTelegramCompanySettings(
  access: AccountsAccess,
  signal: AbortSignal,
  body: PatchTelegramCompanySettingsRequest,
): Promise<TelegramCompanySettingsResponse> {
  const result = await requestJson({ ...options(access, signal), method: 'PATCH', body });
  if (result.api_id !== body.api_id || result.config_version === body.expected_config_version)
    throw new HttpFailure('protocol');
  return result;
}
