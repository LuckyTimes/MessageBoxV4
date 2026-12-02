import { MessageBoxHistoryResponse, type MessageBoxSessionStateResponse } from '@app/contracts';
import { useState, type ReactElement } from 'react';
import { MediaView, mediaHttpTransport, type MediaContext } from '#features/media-ui';
import type { TimelineReplyHistory, TimelineViewProps } from '#features/timeline-ui';
import type { AccessScope } from '#shared/api';

interface TimelineSlots {
  onReplyHistory: (value: TimelineReplyHistory) => void;
  renderAttachments: NonNullable<TimelineViewProps['renderAttachments']>;
}

interface PageProps {
  current: MessageBoxSessionStateResponse | null;
  scope: AccessScope;
  refreshVersion: number;
  onReplyHistory: TimelineSlots['onReplyHistory'];
  renderTimeline: (slots: TimelineSlots) => ReactElement;
}

const mediaHistoryHead = MessageBoxHistoryResponse.pick({
  subject_id: true,
  subject_version: true,
  assignment_version: true,
  dialog_generation: true,
  access_revision: true,
}).strip();

function checkedHistory(value: TimelineReplyHistory, current: PageProps['current']) {
  if (!current || !value || value === 'denied') return null;
  const head = mediaHistoryHead.safeParse(value.head);
  if (
    !head.success ||
    head.data.subject_id !== current.subject_id ||
    head.data.subject_version !== current.subject_version ||
    head.data.assignment_version !== current.assignment_version ||
    head.data.dialog_generation !== current.dialog_generation
  )
    return null;
  return { current, accessRevision: head.data.access_revision, messages: new Set(value.items) };
}

interface HistoryReading {
  history: NonNullable<ReturnType<typeof checkedHistory>>;
  signal: AbortSignal;
  refreshVersion: number;
}

export function Page({
  current,
  scope,
  refreshVersion,
  onReplyHistory,
  renderTimeline,
}: PageProps): ReactElement {
  const [reading, setReading] = useState<HistoryReading | null>(null);
  const history =
    reading?.signal === scope.signal &&
    reading.refreshVersion === refreshVersion &&
    reading.history.current === current &&
    !scope.signal.aborted
      ? reading.history
      : null;
  const context: MediaContext | null = history && {
    scope,
    credentials: { mode: 'local' },
    subjectId: history.current.subject_id,
    generation: history.current.dialog_generation,
    accessRevision: history.accessRevision,
  };
  return renderTimeline({
    onReplyHistory(value) {
      const verified = checkedHistory(value, current);
      setReading(verified && { history: verified, signal: scope.signal, refreshVersion });
      onReplyHistory(value);
    },
    renderAttachments(message) {
      if (!context || !history?.messages.has(message)) return null;
      // The private delivery status decides whether a recorded reference is available.
      return message.attachments.map((attachment) => (
        <MediaView
          key={attachment.id}
          mode="attachment"
          context={context}
          messageId={message.id}
          attachment={attachment}
          transport={mediaHttpTransport}
          incoming={attachment.kind !== 'unsupported'}
        />
      ));
    },
  });
}
