import { Button, State } from '#shared/ui';
import { contactErrorMessage } from '../api/requests';
import type { ContactCard } from '../api/requests';
import styles from './View.module.css';

interface ContactListProps {
  items: readonly ContactCard[];
  selectedId: string | null;
  query: string;
  pending: boolean;
  error: unknown;
  expired: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  onSelect: (id: string) => void;
  onMore: () => void;
  onRestart: () => void;
}

function contactAddresses(contact: ContactCard) {
  const addresses = new Map<string, ContactCard['metadata']['identities'][number]>();
  for (const identity of contact.metadata.identities) {
    const key = JSON.stringify([
      identity.messenger,
      identity.external_peer_id,
      identity.username,
      identity.phone,
    ]);
    addresses.set(key, identity);
  }
  return [...addresses.entries()];
}

function ContactRow({
  contact,
  selected,
  onSelect,
}: {
  contact: ContactCard;
  selected: boolean;
  onSelect: (id: string) => void;
}): React.JSX.Element {
  return (
    <li className={styles['card']}>
      <Button
        variant="quiet"
        aria-pressed={selected}
        onClick={() => {
          onSelect(contact.metadata.id);
        }}
      >
        {contact.metadata.display_name}
      </Button>
      <pre className={styles['phones']} aria-label="Телефоны">
        {contact.phonesJson}
      </pre>
      <ul className={styles['identities']} aria-label="Адреса контакта">
        {contactAddresses(contact).map(([key, identity]) => (
          <li key={key}>
            <span>
              {identity.messenger}: {identity.external_peer_id}
            </span>
            {identity.username !== null && <span>Имя пользователя: {identity.username}</span>}
            {identity.phone !== null && <span>Телефон: {identity.phone}</span>}
          </li>
        ))}
      </ul>
    </li>
  );
}

function listState(props: ContactListProps): React.JSX.Element | null {
  if (props.expired) {
    return (
      <State
        kind="error"
        message="Список изменился. Начните загрузку заново."
        retry={props.onRestart}
      />
    );
  }
  if (props.pending) return <State kind="loading" message="Загружаем контакты…" />;
  if (props.error)
    return (
      <State kind="error" message={contactErrorMessage(props.error)} retry={props.onRestart} />
    );
  if (props.items.length === 0) {
    return (
      <State
        kind="empty"
        message={
          props.query === ''
            ? 'Контактов пока нет. Создайте контакт.'
            : 'По этому запросу контакты не найдены.'
        }
      />
    );
  }
  return null;
}

export function ContactList(props: ContactListProps): React.JSX.Element {
  const status = listState(props);
  if (status) return status;
  return (
    <>
      <ul className={styles['list']} aria-label="Список контактов">
        {props.items.map((contact) => (
          <ContactRow
            key={contact.metadata.id}
            contact={contact}
            selected={contact.metadata.id === props.selectedId}
            onSelect={props.onSelect}
          />
        ))}
      </ul>
      {props.hasMore && (
        <Button variant="secondary" busy={props.loadingMore} onClick={props.onMore}>
          Загрузить ещё
        </Button>
      )}
    </>
  );
}
