import type {
  MessageBoxCapabilityReadiness,
  MessageBoxProviderAccountHistory,
  MessageBoxProviderCapabilitiesResponse,
} from '@app/contracts';

export const readiness: Record<MessageBoxCapabilityReadiness, string> = {
  ready: 'Готов',
  unavailable: 'Недоступен',
  unknown: 'Неизвестно',
};

export function connectionLabel(connected: boolean | null): string {
  if (connected === null) return 'Неизвестно';
  return connected ? 'Подключён' : 'Не подключён';
}

export const healthError = {
  missing: 'Состояние коннектора для аккаунта недоступно.',
  unavailable: 'Не удалось прочитать состояние коннектора.',
};

type CurrentHistory = Extract<MessageBoxProviderAccountHistory, { freshness: 'current' }>;
const historyStates: Record<CurrentHistory['state'], string> = {
  not_requested: 'Восстановление истории не запрашивалось.',
  loading: 'Восстановление истории выполняется.',
  partial: 'История восстановлена частично.',
  complete: 'Ограниченное восстановление истории завершено.',
  failed: 'Восстановить историю не удалось.',
  unsupported: 'Восстановление истории не поддерживается.',
  unknown: 'Состояние восстановления неизвестно.',
};

export function historyLabel(history: MessageBoxProviderAccountHistory | null): string {
  if (!history) return 'Проверяем состояние истории.';
  if (history.freshness === 'current') return historyStates[history.state];
  return history.freshness === 'stale'
    ? 'Наблюдение устарело для текущего состояния аккаунта.'
    : 'Подтверждённых наблюдений пока нет.';
}

const observationTime = new Intl.DateTimeFormat('ru-RU', {
  dateStyle: 'short',
  timeStyle: 'long',
  timeZone: 'UTC',
});

export function observationTimeLabel(observedAt: string): string {
  return ' Подтверждено ' + observationTime.format(new Date(observedAt));
}

type Availability = MessageBoxProviderCapabilitiesResponse['availability'];

const availabilityLabels: Record<NonNullable<Availability>, string> = {
  observed: 'Данные о возможностях получены.',
  unbound: 'Аккаунт не привязан к коннектору.',
  disabled: 'Аккаунт отключён.',
  disconnected: 'Аккаунт не подключён.',
  unknown: 'Доступность наблюдения неизвестна.',
  provider_unavailable: 'Коннектор недоступен для проверки возможностей.',
  invalid_observation: 'Коннектор вернул некорректные данные о возможностях.',
};

export function capabilityAvailabilityLabel(availability: Availability): string {
  return availability === undefined
    ? 'Доступность наблюдения не указана.'
    : availabilityLabels[availability];
}
