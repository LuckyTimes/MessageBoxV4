import type {
  MessageBoxCapabilityReadiness,
  MessageBoxProviderCapabilitiesResponse,
} from '@app/contracts';

export const readiness: Record<MessageBoxCapabilityReadiness, string> = {
  ready: 'Готов',
  unavailable: 'Недоступен',
  unknown: 'Неизвестно',
};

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
