import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import {
  MessageBoxPatchPlatformConnectorConfigurationRequest,
  type MessageBoxPlatformConnectorConfigurationResponse,
} from '@app/contracts';
import { HttpFailure } from '#shared/api';
import {
  readConnectorConfiguration,
  saveConnectorConfiguration,
  type ConnectorKey,
} from '../api/connector-requests';
import type { PlatformAuth } from './platform-auth-state';

type Configuration = MessageBoxPlatformConnectorConfigurationResponse;
type Readback = 'conflict' | 'uncertain';
type Selection = Readonly<{
  key: ConnectorKey;
  configuration: Configuration | null;
  draft: string | null;
  readback: Readback | null;
  pending: 'read' | 'save' | null;
  notice?: string;
  error?: string;
}>;
const timeoutMs = 15_000;

function saveFailure(error: unknown): Pick<Selection, 'readback' | 'error'> {
  if (error instanceof HttpFailure && error.kind === 'http') {
    if (error.code === 'VERSION_CONFLICT')
      return { readback: 'conflict', error: 'Версия изменилась. Перечитайте конфигурацию.' };
    if (error.code !== 'COMMAND_OUTCOME_UNKNOWN' && (error.status ?? 500) < 500)
      return {
        readback: null,
        error:
          error.code === 'VALIDATION_FAILED'
            ? 'Сервер отклонил адрес. Используйте утверждённый endpoint.'
            : 'Сервер отклонил изменение.',
      };
  }
  return {
    readback: 'uncertain',
    error: 'Исход сохранения неизвестен. Перечитайте конфигурацию.',
  };
}

type ConfigurationModel = Readonly<{
  selection: Selection | null;
  select: (key: ConnectorKey) => void;
  reload: () => void;
  edit: (endpoint: string) => void;
  save: () => void;
}>;

class ConnectorConfiguration {
  private selection: Selection | null = null;
  private active: AbortController | null = null;
  private readonly listeners = new Set<() => void>();

  private readonly auth: PlatformAuth;

  constructor(auth: PlatformAuth) {
    this.auth = auth;
  }

  getSnapshot = (): Selection | null => this.selection;

  subscribe = (notify: () => void): (() => void) => {
    this.listeners.add(notify);
    return () => {
      this.listeners.delete(notify);
    };
  };

  stop(): void {
    this.active?.abort();
    this.active = null;
    this.selection = null;
  }

  private publish(value: Selection): void {
    this.selection = value;
    for (const notify of this.listeners) notify();
  }

  private async run(
    next: Selection,
    request: (signal: AbortSignal) => Promise<Configuration>,
    succeeded: (configuration: Configuration) => Selection,
    failed: (error: unknown) => Partial<Selection>,
  ) {
    this.active?.abort();
    const operation = new AbortController();
    this.active = operation;
    this.publish(next);
    const signal = AbortSignal.any([operation.signal, AbortSignal.timeout(timeoutMs)]);
    try {
      const result = await request(signal);
      if (this.active === operation) this.publish(succeeded(result));
    } catch (error) {
      if (this.active !== operation) return;
      if (error instanceof HttpFailure && (error.status === 401 || error.status === 403)) {
        this.auth.close('Платформенный доступ закрыт. Данные скрыты.');
        return;
      }
      this.publish({ ...next, pending: null, ...failed(error) });
    } finally {
      if (this.active === operation) this.active = null;
    }
  }

  private read(next: Selection): void {
    void this.run(
      { ...next, pending: 'read', error: undefined, notice: undefined },
      (signal) => readConnectorConfiguration(this.auth.access(), next.key, signal),
      (configuration) => ({
        ...next,
        pending: null,
        configuration,
        readback: null,
        error: undefined,
        notice:
          next.readback === 'uncertain'
            ? 'Текущее состояние прочитано. Подтверждение первоначального запроса не получено.'
            : next.readback === 'conflict'
              ? 'Текущая версия прочитана.'
              : undefined,
      }),
      (error) => ({
        error:
          error instanceof HttpFailure && error.status === 404
            ? 'Коннектор с этой парой недоступен.'
            : 'Не удалось прочитать конфигурацию. Перечитайте её.',
        configuration: null,
      }),
    );
  }

  select = (key: ConnectorKey): void => {
    if (this.selection?.pending === 'save') return;
    if (
      this.selection?.key.provider === key.provider &&
      this.selection.key.connectorId === key.connectorId
    ) {
      this.reload();
      return;
    }
    this.read({ key, pending: null, configuration: null, draft: null, readback: null });
  };

  reload = (): void => {
    const next = this.selection;
    if (next && !next.pending) this.read(next);
  };

  edit = (endpoint: string): void => {
    const next = this.selection;
    if (next?.configuration && !next.pending && !next.readback)
      this.publish({ ...next, draft: endpoint });
  };

  save = (): void => {
    const next = this.selection;
    if (!next?.configuration || next.pending || next.readback) return;
    const endpoint = next.draft ?? next.configuration.approvedEndpoint;
    if (endpoint === next.configuration.endpoint) return;
    const input = MessageBoxPatchPlatformConnectorConfigurationRequest.safeParse({
      endpoint,
      expectedVersion: next.configuration.configVersion,
    });
    if (!input.success) {
      this.publish({
        ...next,
        notice: undefined,
        error: 'Введите HTTP(S) origin без пути и параметров.',
      });
      return;
    }
    void this.run(
      { ...next, pending: 'save', error: undefined, notice: undefined },
      (signal) => saveConnectorConfiguration(this.auth.access(), next.key, input.data, signal),
      (configuration) => ({
        ...next,
        pending: null,
        configuration,
        error: undefined,
        draft: null,
        notice: 'Сервер подтвердил сохранение.',
      }),
      (error) =>
        error instanceof HttpFailure && error.status === 404
          ? { configuration: null, error: 'Коннектор с этой парой недоступен.' }
          : saveFailure(error),
    );
  };
}

export function useConnectorConfiguration(auth: PlatformAuth): ConfigurationModel {
  const [model] = useState(() => new ConnectorConfiguration(auth));
  const selection = useSyncExternalStore(model.subscribe, model.getSnapshot, model.getSnapshot);
  useLayoutEffect(
    () => () => {
      model.stop();
    },
    [model],
  );
  return {
    selection,
    select: model.select,
    reload: model.reload,
    edit: model.edit,
    save: model.save,
  };
}
