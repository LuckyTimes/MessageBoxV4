import { State } from '#shared/ui';
import { contactErrorMessage } from '../api/requests';
import type { ContactDetails as Details } from '../api/requests';
import styles from './View.module.css';

interface ContactDetailsProps {
  contact: Details | undefined;
  pending: boolean;
  error: unknown;
}
const kindLabels = {
  direct: 'Личный разговор',
  group: 'Группа',
  channel: 'Канал',
  unknown: 'Тип не определён',
};
type Conversation = Details['metadata']['conversations'][number];

function ConversationRow({ value }: { value: Conversation }): React.JSX.Element {
  return (
    <li className={styles['conversation']}>
      <strong>{kindLabels[value.kind]}</strong>
      <span>Мессенджер: {value.identity.messenger}</span>
      <span>Аккаунт: {value.account_id}</span>
      <span>Разговор: {value.external_conversation_id}</span>
      <span>Адрес: {value.identity.external_peer_id}</span>
      {value.identity.username !== null && <span>Имя пользователя: {value.identity.username}</span>}
      {value.identity.phone !== null && <span>Телефон: {value.identity.phone}</span>}
    </li>
  );
}

function Responsibility({
  value,
}: {
  value: Details['metadata']['responsibility'];
}): React.JSX.Element {
  if (value === null) return <p>Данные об ответственности скрыты правилами доступа.</p>;
  if (value.state === 'none') return <p>Ответственный не назначен.</p>;
  return (
    <dl className={styles['facts']}>
      <dt>Ответственный</dt>
      <dd>{value.owner_user_id}</dd>
      <dt>Группа рабочей сессии</dt>
      <dd>{value.group_id}</dd>
    </dl>
  );
}

export function ContactDetails({
  contact,
  pending,
  error,
}: ContactDetailsProps): React.JSX.Element {
  if (pending) return <State kind="loading" message="Загружаем карточку…" />;
  if (error) return <State kind="error" message={contactErrorMessage(error)} />;
  if (!contact) return <State kind="empty" message="Карточка не выбрана." />;
  return (
    <article className={styles['details']}>
      <h3>{contact.metadata.display_name}</h3>
      <p>Данные контакта доступны только для просмотра.</p>
      <h4>Телефоны</h4>
      <pre className={styles['phones']}>{contact.phonesJson}</pre>
      <p>Текущая группа: {contact.metadata.current_group_id ?? 'Без текущей группы'}</p>
      <h4>Ответственность</h4>
      <Responsibility value={contact.metadata.responsibility} />
      <h4>Каналы и адреса</h4>
      {contact.metadata.conversations.length === 0 ? (
        <p>У контакта пока нет разговоров.</p>
      ) : (
        <ul className={styles['identities']}>
          {contact.metadata.conversations.map((value) => (
            <ConversationRow key={value.id} value={value} />
          ))}
        </ul>
      )}
      <p className={styles['history']}>
        История доступна только при действующем доступе к контакту и к историческим группам
        сообщений. Наличие канала не открывает всю его историю.
      </p>
    </article>
  );
}
