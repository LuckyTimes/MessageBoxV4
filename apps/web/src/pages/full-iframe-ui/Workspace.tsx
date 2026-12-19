import type { MessageBoxDialogResponse, MessageBoxSessionStateResponse } from '@app/contracts';
import { useState } from 'react';
import type { InboxViewProps } from '#features/inbox-ui';
import {
  useCurrentSession,
  type CabinetProjection,
  type Workspace as Cabinet,
} from '#features/full-iframe-ui';
import type { useCabinetDrafts } from '#features/composer-ui';
import { ContactBinding } from '#features/contacts-ui';
import { Community } from './Community';
import { Conversation } from './Conversation';

type Props = Readonly<{
  workspace: Cabinet;
  projection: CabinetProjection;
  actions: {
    scope: Cabinet['scope'];
    session: { principal: CabinetProjection['principal'] };
    drafts: ReturnType<typeof useCabinetDrafts>;
  };
  row: MessageBoxDialogResponse;
  filters: NonNullable<InboxViewProps['navigation']>['filters'];
  manual: number;
  degraded: boolean;
  refresh: () => void;
}>;
export type Channel = MessageBoxDialogResponse['conversations'][number];
export type Selected = Props & { current: MessageBoxSessionStateResponse; channel: Channel | null };

function label(channel: Channel) {
  const { identity } = channel;
  return [
    identity.messenger,
    identity.username ?? identity.phone ?? channel.account_id,
    channel.external_conversation_id,
  ].join(' · ');
}

function Binding({ row, current, actions, channel, refresh }: Selected) {
  const { scope } = actions;
  if (channel?.kind !== 'direct') return null;
  if (row.kind === 'contact' && scope.cabinet.principal.role !== 'tenant_admin')
    return <p>Изменить существующую привязку может администратор организации.</p>;
  const access = {
    scope,
    credentials: scope.cabinet.credentials(),
    onAccessLost: scope.cabinet.revoke,
  };
  return (
    <ContactBinding
      access={access}
      source={{ current, accountId: channel.account_id, conversationId: channel.id }}
      onRefresh={refresh}
      onBound={(id) => {
        if (scope.signal.aborted) return;
        window.location.hash = 'messages/' + id;
        refresh();
      }}
      onRevoked={scope.cabinet.revoke}
    />
  );
}

function useChannel(row: MessageBoxDialogResponse, accountId: string) {
  const [choice, choose] = useState('');
  const channels = row.conversations.filter((item) => !accountId || item.account_id === accountId);
  const channel = channels.length === 1 ? channels[0] : channels.find((item) => item.id === choice);
  return { channels, channel: channel ?? null, choose };
}
function SelectedDialog(props: Props & { current: MessageBoxSessionStateResponse }) {
  const { row, filters, degraded, current } = props;
  const { channels, channel, choose } = useChannel(row, filters.accountId);
  const selected = { ...props, channel };
  return (
    <>
      <h2>{row.display_name}</h2>
      {channels.length > 1 ? (
        <label>
          Канал диалога
          <select
            value={channel?.id ?? ''}
            onChange={(event) => {
              choose(event.target.value);
            }}
          >
            <option value="">Выберите канал</option>
            {channels.map((item) => (
              <option key={item.id} value={item.id}>
                {label(item)}
              </option>
            ))}
          </select>
        </label>
      ) : (
        channel && <p>{label(channel)}</p>
      )}
      {degraded && <p role="status">До восстановления связи управление приостановлено.</p>}
      {!degraded && channel && <Binding {...selected} key={channel.id} />}
      {!degraded && channel && (
        <Community
          {...selected}
          channel={channel}
          key={channel.id + '/' + String(current.dialog_generation)}
        />
      )}
      <Conversation {...selected} />
    </>
  );
}

export function Workspace(props: Props): React.JSX.Element {
  const current = useCurrentSession({ scope: props.workspace.scope, subjectId: props.row.id });
  if (current.isError)
    return <p role="alert">Не удалось подтвердить сессию диалога. Обновите данные.</p>;
  if (!current.data) return <p role="status">Проверяем сессию диалога…</p>;
  return <SelectedDialog {...props} current={current.data} />;
}
