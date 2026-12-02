import {
  useEffectEvent,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import {
  TimelineView,
  type TimelineReplyHistory,
  type TimelineViewProps,
} from '#features/timeline-ui';

type PageProps = Pick<
  TimelineViewProps,
  | 'access'
  | 'accountId'
  | 'csrfToken'
  | 'refreshVersion'
  | 'onReadConfirmed'
  | 'onAccessLost'
  | 'renderRetry'
  | 'renderAttachments'
> &
  Readonly<{
    current: TimelineViewProps['current'] | null;
    pendingSubjectId?: string;
    refresh: () => void;
    onReplyHistory?: (value: TimelineReplyHistory) => void;
    renderSession: (onModalChange: (open: boolean) => void) => ReactNode;
  }>;

function ReplyHistory({
  value,
  publish,
  subjectVersion,
  recheck,
}: {
  value: TimelineReplyHistory;
  publish: NonNullable<PageProps['onReplyHistory']>;
  subjectVersion: number;
  recheck: () => void;
}): null {
  const announce = useEffectEvent(() => {
    publish(value);
    if (value && value !== 'denied' && value.head.subject_version > subjectVersion) recheck();
  });
  useLayoutEffect(() => {
    announce();
  }, [value, subjectVersion]);
  return null;
}

export function Page({
  current,
  pendingSubjectId,
  refresh,
  renderSession,
  onReplyHistory,
  ...timeline
}: PageProps): ReactElement {
  const [modalOpen, setModalOpen] = useState(false);
  const rechecked = useRef<string | null>(null);

  function recheckContext(): void {
    if (!current || timeline.access.scope.signal.aborted) return;
    const fence = JSON.stringify([
      current.subject_id,
      current.subject_version,
      current.assignment_version,
      current.dialog_generation,
    ]);
    // An unchanged session response must not trigger another automatic recheck.
    if (rechecked.current === fence) return;
    rechecked.current = fence;
    refresh();
  }

  return (
    <>
      {renderSession(setModalOpen)}
      <TimelineView
        {...timeline}
        current={current}
        pendingSubjectId={pendingSubjectId}
        modalOpen={modalOpen}
        onContextChanged={recheckContext}
        renderReplyHistory={
          current && onReplyHistory
            ? (value) => (
                <ReplyHistory
                  value={value}
                  publish={onReplyHistory}
                  subjectVersion={current.subject_version}
                  recheck={recheckContext}
                />
              )
            : undefined
        }
      />
    </>
  );
}
