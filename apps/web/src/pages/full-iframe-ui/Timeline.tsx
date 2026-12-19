import { useState } from 'react';
import type { MessageBoxHistoryMessage } from '@app/contracts';
import type { SessionContext, SessionReplyContext } from '#features/session-ui';
import { TimelineView } from '#features/timeline-ui';
import { MediaView, mediaHttpTransport } from '#features/media-ui';
import { Button } from '#shared/ui';
import { Composer } from './Composer';
import type { Selected } from './Workspace';

export interface TimelineProps {
  selection: Selected;
  context: SessionContext;
  modal: boolean;
  reply: SessionReplyContext | null;
  invalidate: () => void;
}

function attachments({ actions, current }: Selected, message: MessageBoxHistoryMessage) {
  const { scope } = actions;
  const context = {
    scope,
    credentials: scope.cabinet.credentials(),
    subjectId: current.subject_id,
    generation: current.dialog_generation,
    accessRevision: scope.cabinet.revision,
  };
  return message.attachments.map((attachment) => (
    <MediaView
      key={attachment.id}
      mode="attachment"
      context={context}
      transport={mediaHttpTransport}
      messageId={message.id}
      attachment={attachment}
      incoming={attachment.kind !== 'unsupported'}
    />
  ));
}

function eligible({ reply, selection }: TimelineProps, row: MessageBoxHistoryMessage) {
  return (
    reply &&
    row.status === 'failed' &&
    row.direction === 'outbound' &&
    row.content.kind === 'text' &&
    !row.attachments.length &&
    row.session_id === reply.sessionId &&
    row.conversation_id === reply.conversationId &&
    row.account.id === reply.accountId &&
    row.author.kind === 'user' &&
    row.author.user_id === selection.projection.principal.userId
  );
}

export function Timeline(props: TimelineProps): React.JSX.Element {
  const { selection, context, modal } = props;
  const { projection, actions, row, current, refresh, workspace, filters } = selection;
  const [retry, choose] = useState('');
  const [last, remember] = useState({ preview: row.preview, version: 0 });
  if (
    last.preview?.id !== row.preview?.id ||
    last.preview?.occurred_at !== row.preview?.occurred_at
  )
    remember({ preview: row.preview, version: last.version + 1 });
  return (
    <TimelineView
      access={{ scope: actions.scope, principal: projection.principal }}
      current={current}
      accountId={filters.accountId || null}
      modalOpen={modal || selection.degraded}
      refreshVersion={context.refreshVersion + last.version}
      unreadCount={row.unread_count}
      onReadConfirmed={refresh}
      onAccessLost={workspace.session.revoke}
      onContextChanged={refresh}
      renderAttachments={(message) => attachments(selection, message)}
      renderRetry={(message) =>
        eligible(props, message) && (
          <Button
            variant="quiet"
            aria-pressed={retry === message.id}
            onClick={() => {
              choose(message.id);
            }}
          >
            Выбрать для повтора
          </Button>
        )
      }
      renderReplyHistory={(history) => <Composer {...props} history={history} retry={retry} />}
    />
  );
}
