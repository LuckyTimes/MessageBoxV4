import type { MessageBoxSessionStateResponse } from '@app/contracts';
import {
  CommunityView,
  type CommunityBranch,
  type CommunityViewProps,
} from '#features/community-ui';
import type { TimelineViewProps } from '#features/timeline-ui';
import { useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';

type CommunityProjection = Readonly<{
  current: MessageBoxSessionStateResponse;
  view: Omit<CommunityViewProps, 'branch' | 'privateAvatar'> & {
    branch?: Pick<CommunityBranch, 'rootId' | 'read' | 'refresh'>;
  };
}>;

type ModalChange = (open: boolean) => void;

type PageProps = Readonly<{
  access: TimelineViewProps['access'];
  current: MessageBoxSessionStateResponse | null;
  accountId: string;
  community?: CommunityProjection;
  onModalChange: ModalChange;
  renderSession: (onModalChange: ModalChange) => ReactNode;
}>;

function currentProjection({ access, current, accountId, community }: PageProps) {
  if (!current || community?.current !== current) return null;
  const { view } = community;
  const isCurrent =
    view.scope === access.scope &&
    !access.scope.signal.aborted &&
    view.tenantId === access.principal.tenantId &&
    view.subjectId === current.subject_id &&
    (!accountId || view.accountId === accountId.toLowerCase());
  return isCurrent ? community : null;
}

function CommunityPanel({
  view,
  epoch,
  setStoryModal,
}: {
  view: CommunityProjection['view'];
  epoch: number;
  setStoryModal: (epoch: number | null) => void;
}): ReactElement {
  const panel = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = panel.current;
    if (!node) return;
    const notify = () => {
      setStoryModal(node.querySelector('dialog[open]') ? epoch : null);
    };
    // The shared Dialog owns showModal and can also close when the viewer unmounts.
    const observer = new MutationObserver(notify);
    observer.observe(node, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ['open'],
    });
    notify();
    return () => {
      observer.disconnect();
    };
  }, [epoch, setStoryModal]);
  const { branch } = view;
  return (
    <div ref={panel}>
      <CommunityView
        {...view}
        branch={branch && { rootId: branch.rootId, read: branch.read, refresh: branch.refresh }}
        privateAvatar={undefined}
      />
    </div>
  );
}

export function Page(props: PageProps): ReactElement {
  const { onModalChange, renderSession } = props;
  const projection = currentProjection(props);
  const [lifetime, setLifetime] = useState({ projection, epoch: 0 });
  const [storyModal, setStoryModal] = useState<number | null>(null);
  const [sessionModal, setSessionModal] = useState(false);
  if (lifetime.projection !== projection) setLifetime({ projection, epoch: lifetime.epoch + 1 });
  const hasModal = sessionModal || (projection !== null && storyModal === lifetime.epoch);
  useLayoutEffect(() => {
    onModalChange(hasModal);
  }, [hasModal, onModalChange]);
  return (
    <>
      {projection && (
        <CommunityPanel
          key={lifetime.epoch}
          view={projection.view}
          epoch={lifetime.epoch}
          setStoryModal={setStoryModal}
        />
      )}
      {renderSession(setSessionModal)}
    </>
  );
}
