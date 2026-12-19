import type { AccessScope } from '#shared/api';
import { Button, Dialog } from '#shared/ui';
import { useLayoutEffect, useRef, type RefObject, type ReactElement } from 'react';
import { useStories } from '../model/use-state';
import { PrivateVisual, type StoriesInput, type CommunityViewProps } from '../index';
import styles from './View.module.css';

type Heading = RefObject<HTMLHeadingElement | null>;

export function StorySection({
  props,
  heading,
}: {
  props: CommunityViewProps;
  heading: Heading;
}): ReactElement {
  if (props.stories)
    return <StoryViewer input={props.stories} scope={props.scope} heading={heading} />;
  if (props.storyCapability === false) return <p role="status">Истории не поддерживаются.</p>;
  if (props.storyCapability === null) return <p role="status">Доступность историй неизвестна.</p>;
  return <p role="status">Список историй недоступен.</p>;
}

const storyMessages = {
  denied: 'Доступ к истории закрыт.',
  unsupported: 'Истории не поддерживаются.',
  partial: 'Получены неполные данные историй.',
  unknown: 'Доступность историй неизвестна.',
  loading: 'Загрузка истории…',
  failed: 'Не удалось загрузить историю.',
};

type StoryModel = ReturnType<typeof useStories>;

interface ViewerProps {
  input: StoriesInput;
  scope: AccessScope;
  heading: Heading;
}
function StoryViewer({ input, scope, heading }: ViewerProps) {
  const { list } = input;
  const model = useStories(scope, input);
  const status = typeof list === 'object' ? (list?.status ?? 'unknown') : list;
  if (!list || typeof list !== 'object' || !('stories' in list))
    return (
      <p role="status">{status === 'complete' ? storyMessages.failed : storyMessages[status]}</p>
    );
  return (
    <>
      {status === 'partial' && <p role="status">{storyMessages.partial}</p>}
      <StoryControls
        model={model}
        heading={heading}
        nextPage={input.nextPage}
        partial={status === 'partial'}
      />
    </>
  );
}

function StoryControls({ model, heading, nextPage, partial }: StoryProps & { partial: boolean }) {
  const {
    current,
    available: [first],
    select,
    notice,
  } = model;
  const message = storyNotice(notice);
  const empty = !first && !notice && !partial;
  const canLoad = !current && notice !== 'denied' && nextPage;
  return (
    <>
      {empty && <p role="status">Нет активных историй.</p>}
      {first && <Button onClick={select.bind(null, first)}>Открыть истории</Button>}
      {notice && <p role="status">{message}</p>}
      {canLoad && <StoryNextPage {...nextPage} />}
      {current && (
        <StoryDialog model={model} current={current} heading={heading} nextPage={nextPage} />
      )}
    </>
  );
}

type ActiveStory = NonNullable<StoryModel['current']>;

function storyNotice(notice: StoryModel['notice']) {
  return notice === 'expired' ? 'Срок действия истории истёк.' : storyMessages.denied;
}

interface StoryProps {
  model: StoryModel;
  heading: Heading;
  nextPage?: StoriesInput['nextPage'];
}

function StoryNextPage({ load, busy, failed }: NonNullable<StoriesInput['nextPage']>) {
  return (
    <Button onClick={load} disabled={busy}>
      {busy ? 'Загрузка…' : failed ? 'Повторить загрузку историй' : 'Загрузить ещё истории'}
    </Button>
  );
}
function StoryDialog({ model, current, heading, nextPage }: StoryProps & { current: ActiveStory }) {
  const { available, index, close, select } = model;
  const steps = [
    { story: available[index - 1], label: 'Назад' },
    { story: available[index + 1], label: 'Вперёд' },
  ];
  const ref = useStoryFocus(heading);
  return (
    <Dialog open title="История" onClose={close}>
      <div ref={ref} className={styles['viewer']}>
        <StoryContent key={current.id} current={current} />
        <div className={styles['navigation']}>
          {steps.map(({ story, label }) => (
            <Button key={label} disabled={!story} onClick={select.bind(null, story)}>
              {label}
            </Button>
          ))}
          {nextPage && <StoryNextPage {...nextPage} />}
        </div>
      </div>
    </Dialog>
  );
}

function StoryContent({ current: { metadata, media } }: { current: ActiveStory }) {
  if (typeof metadata === 'string') return <p role="status">{storyMessages[metadata]}</p>;
  if (metadata.status !== 'available') return <p role="status">{storyMessages[metadata.status]}</p>;
  const { story, author } = metadata;
  const text = story.kind === 'text' ? story.text : story.caption;
  return (
    <>
      {author.display_name && <p>{author.display_name}</p>}
      {text && <p className={styles['storyText']}>{text}</p>}
      {story.kind !== 'text' && <StoryMedia kind={story.kind} media={media} />}
    </>
  );
}

function StoryMedia({ kind, media }: { kind: 'image' | 'video'; media: ActiveStory['media'] }) {
  if (media === 'loading') return <p role="status">Загрузка медиа истории…</p>;
  const label = kind === 'image' ? 'Изображение истории' : 'Видео истории';
  return (
    <PrivateVisual blob={media instanceof Blob ? media : undefined} label={label} kind={kind} />
  );
}

function useStoryFocus(
  heading: RefObject<HTMLHeadingElement | null>,
): RefObject<HTMLDivElement | null> {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current?.closest('dialog');
    const trigger = document.activeElement;
    const target = heading.current;
    return () => {
      if (!dialog?.contains(document.activeElement)) return;
      if (trigger instanceof HTMLElement && trigger.isConnected) return;
      dialog.close();
      target?.focus();
    };
  }, [heading]);
  return ref;
}
