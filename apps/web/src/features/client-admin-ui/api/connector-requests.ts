import {
  MessageBoxPatchPlatformConnectorConfigurationRequest,
  MessageBoxPlatformConnectorConfigurationResponse,
  MessageBoxProvider,
} from '@app/contracts';
import { requestJson } from '#shared/api';
import type { PlatformAccess } from './platform-requests';

export type ConnectorKey = Readonly<{ provider: MessageBoxProvider; connectorId: string }>;

export function parseConnectorKey(provider: unknown, connectorId: unknown): ConnectorKey | null {
  const value = MessageBoxProvider.safeParse(provider);
  if (!value.success || typeof connectorId !== 'string') return null;
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,127}$/u.test(connectorId)) return null;
  return { provider: value.data, connectorId };
}

function configurationPath(key: ConnectorKey): string {
  return `/v1/platform/connectors/${key.provider}/${encodeURIComponent(key.connectorId)}/configuration`;
}

export function readConnectorConfiguration(
  access: PlatformAccess,
  key: ConnectorKey,
  signal: AbortSignal,
): Promise<MessageBoxPlatformConnectorConfigurationResponse> {
  return requestJson({
    endpoint: configurationPath(key),
    scope: access.scope,
    credentials: { mode: 'local' },
    signal,
    schema: MessageBoxPlatformConnectorConfigurationResponse,
  });
}

export function saveConnectorConfiguration(
  access: PlatformAccess,
  key: ConnectorKey,
  body: MessageBoxPatchPlatformConnectorConfigurationRequest,
  signal: AbortSignal,
): Promise<MessageBoxPlatformConnectorConfigurationResponse> {
  return requestJson({
    endpoint: configurationPath(key),
    method: 'PATCH',
    scope: access.scope,
    credentials: { mode: 'local', csrf: access.csrf },
    body: MessageBoxPatchPlatformConnectorConfigurationRequest.parse(body),
    signal,
    schema: MessageBoxPlatformConnectorConfigurationResponse,
  });
}
