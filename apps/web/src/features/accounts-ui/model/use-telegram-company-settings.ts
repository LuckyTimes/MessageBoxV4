import { useLayoutEffect, useState, useSyncExternalStore } from 'react';
import { PatchTelegramCompanySettingsRequest } from '@app/contracts';
import type { TelegramCompanySettingsResponse } from '@app/contracts';
import { HttpFailure } from '#shared/api';
import {
  readTelegramCompanySettings,
  saveTelegramCompanySettings,
} from '../api/telegram-company-settings';
import type { AccountsLifetime } from './use-state';

const messages = {
  conflict: 'Состояние изменилось. Перечитайте данные перед новой командой.',
  uncertain: 'Результат не подтверждён. Перечитайте данные на сервере.',
  rejected: 'Сервер отклонил изменение.',
  readFailed: 'Не удалось прочитать настройки Telegram.',
  invalid: 'Введите корректный API ID и API hash из 32 шестнадцатеричных символов.',
  missingHash: 'Для нового API ID введите API hash.',
  saved: 'Сервер подтвердил изменение.',
} as const;

type Feedback = keyof typeof messages;
type Configuration = TelegramCompanySettingsResponse;
type Selection = Readonly<{
  configuration: Configuration | null;
  pending: 'read' | 'save' | null;
  feedback?: Feedback;
  draftApiId?: number;
}>;
const initial: Selection = { configuration: null, pending: 'read' };

function saveFailure(error: unknown): Feedback {
  if (error instanceof HttpFailure && error.kind === 'http') {
    if (error.code === 'VERSION_CONFLICT') return 'conflict';
    if (error.code === 'VALIDATION_FAILED') return 'rejected';
  }
  return 'uncertain';
}

class CompanySettings {
  private snapshot = initial;
  private frame: AbortController | null = null;
  private readonly listeners = new Set<() => void>();

  private readonly lifetime: AccountsLifetime;

  constructor(lifetime: AccountsLifetime) {
    this.lifetime = lifetime;
  }

  getSnapshot = (): Selection => this.snapshot;

  subscribe = (notify: () => void): (() => void) => {
    this.listeners.add(notify);
    return () => {
      this.listeners.delete(notify);
    };
  };

  private publish(snapshot: Selection): void {
    this.snapshot = snapshot;
    for (const notify of this.listeners) notify();
  }

  mount(): () => void {
    const frame = new AbortController();
    this.frame = frame;
    this.read();
    return () => {
      frame.abort();
      this.frame = null;
      this.snapshot = initial;
    };
  }

  private run(
    next: Selection,
    request: (signal: AbortSignal) => Promise<Configuration>,
    failed: (error: unknown) => Feedback,
    success?: Feedback,
  ): void {
    const signal = this.frame?.signal;
    if (!signal || !this.lifetime.active(signal)) return;
    this.publish(next);
    const requestSignal = AbortSignal.any([signal, AbortSignal.timeout(15_000)]);
    void this.lifetime
      .guard(signal, () => request(requestSignal))
      .then(
        (configuration) => {
          if (this.lifetime.active(signal))
            this.publish({
              configuration,
              pending: null,
              feedback: success,
              draftApiId: success ? undefined : next.draftApiId,
            });
        },
        (error: unknown) => {
          if (this.lifetime.active(signal))
            this.publish({
              configuration: next.configuration,
              pending: null,
              feedback: failed(error),
              draftApiId: next.draftApiId,
            });
        },
      );
  }

  private read(): void {
    this.run(
      { ...initial, draftApiId: this.snapshot.draftApiId },
      (signal) => readTelegramCompanySettings(this.lifetime.access, signal),
      () => 'readFailed',
    );
  }

  reload = (): void => {
    if (!this.snapshot.pending) this.read();
  };

  save = (apiId: number, hash: string): void => {
    const { configuration, pending, feedback } = this.snapshot;
    if (!configuration || pending || needsReadback(feedback)) return;
    const input = PatchTelegramCompanySettingsRequest.safeParse({
      api_id: apiId,
      ...(hash ? { api_hash: hash } : {}),
      expected_config_version: configuration.config_version,
    });
    if (!input.success || (!hash && apiId !== configuration.api_id)) {
      this.publish({
        configuration,
        pending: null,
        feedback: input.success ? 'missingHash' : 'invalid',
      });
      return;
    }
    this.run(
      { configuration, pending: 'save', draftApiId: apiId },
      (signal) => saveTelegramCompanySettings(this.lifetime.access, signal, input.data),
      saveFailure,
      'saved',
    );
  };
}

function needsReadback(feedback: Feedback | undefined): boolean {
  return feedback === 'conflict' || feedback === 'uncertain';
}

type SettingsModel = Readonly<{
  configuration: Selection['configuration'];
  pending: Selection['pending'];
  draftApiId: Selection['draftApiId'];
  canSave: boolean;
  feedback: { kind: Feedback; message: string } | undefined;
  save: (apiId: number, hash: string) => void;
  reload: () => void;
}>;

export function useTelegramCompanySettings(lifetime: AccountsLifetime): SettingsModel {
  const [model] = useState(() => new CompanySettings(lifetime));
  const { configuration, pending, feedback, draftApiId } = useSyncExternalStore(
    model.subscribe,
    model.getSnapshot,
    model.getSnapshot,
  );
  useLayoutEffect(() => model.mount(), [model]);
  return {
    configuration,
    pending,
    draftApiId,
    canSave: configuration !== null && !pending && !needsReadback(feedback),
    feedback: feedback && { kind: feedback, message: messages[feedback] },
    save: model.save,
    reload: model.reload,
  };
}
