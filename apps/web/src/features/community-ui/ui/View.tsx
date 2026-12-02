import { MessageBoxStoryListResponse } from '@app/contracts';
import type { AccessScope } from '#shared/api';
import { Button, Dialog } from '#shared/ui';
import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
  type JSX,
} from 'react';
import { useCommunity, useStories, useStoryFocus } from '../model/use-state';
import type { CommunityBranch, CommunityViewProps, StoriesInput } from '../index';
import styles from './View.module.css';

type Heading = RefObject<HTMLHeadingElement | null>;

export function CommunityView(props: CommunityViewProps): JSX.Element {
  const { scope } = props;
  const heading = useRef<HTMLHeadingElement>(null);
  const headingId = useId();
  const revoked = useSyncExternalStore(
    (notify) => {
      scope.signal.addEventListener('abort', notify);
      return () => {
        scope.signal.removeEventListener('abort', notify);
      };
    },
    () => scope.signal.aborted,
  );
  const [boundary, setBoundary] = useState({ scope, epoch: 0 });
  if (boundary.scope !== scope) setBoundary({ scope, epoch: boundary.epoch + 1 });
  const key = JSON.stringify([boundary.epoch, scope.identity, contextIdentity(props)]);

  return (
    <section className={styles['panel']} aria-labelledby={headingId}>
      <h2 ref={heading} id={headingId} tabIndex={-1}>
        Сообщества и истории
      </h2>
      {revoked ? (
        <p role="status">Доступ закрыт.</p>
      ) : (
        <ScopedView key={key} props={props} heading={heading} />
      )}
    </section>
  );
}

function contextIdentity({
  tenantId,
  accountId,
  subjectId,
  conversationId,
  participantId,
  branch,
  chatKind,
}: CommunityViewProps) {
  return [tenantId, accountId, subjectId, conversationId, participantId, branch?.rootId, chatKind];
}

function ScopedView({ props, heading }: { props: CommunityViewProps; heading: Heading }) {
  const root = useRef<HTMLDivElement>(null);
  const { state, tree, open, verify } = useCommunity(props.scope, props.accountId, props.branch);
  useLayoutEffect(() => {
    const node = root.current;
    const target = heading.current;
    return () => {
      if (!node?.contains(document.activeElement)) return;
      node.querySelector<HTMLDialogElement>('dialog[open]')?.close();
      target?.focus();
    };
  }, [heading]);
  const visible = state === 'idle' || state === 'opening';
  useLayoutEffect(() => {
    if (state !== 'idle' && state !== 'opening') heading.current?.focus();
  }, [heading, state]);

  return (
    <div ref={root} className={styles['panel']}>
      {visible ? (
        <>
          {props.branch && <BranchView branch={props.branch} model={{ state, tree, open }} />}
          <Avatar blob={props.privateAvatar} />
          {props.chatKind === 'direct' && <StorySection props={props} heading={heading} />}
        </>
      ) : (
        <div role="status" aria-busy={state === 'checking'}>
          {openMessages[state]}
          {state === 'unconfirmed' && <Button onClick={verify}>Проверить переход</Button>}
        </div>
      )}
    </div>
  );
}

const openMessages = {
  checking: 'Проверяем результат открытия…',
  unconfirmed: 'Результат открытия неизвестен.',
  committed: 'Переход подтверждён.',
  denied: 'Доступ закрыт.',
};

const branchMessages = {
  idle: 'Ветка ещё не загружена.',
  loading: 'Загрузка ветки…',
  failed: 'Не удалось загрузить ветку.',
  unknown: 'Состояние сообщества неизвестно.',
  partial: 'Получены неполные данные сообщества.',
  error: 'Не удалось загрузить ветку.',
  stale: 'Данные сообщества устарели.',
  unsupported: 'Сообщества недоступны для этого подключения.',
  denied: 'Доступ к сообществу закрыт.',
};

type CommunityModel = ReturnType<typeof useCommunity>;

interface BranchProps {
  branch: CommunityBranch;
  model: Omit<CommunityModel, 'verify'>;
}
function BranchView({ branch, model }: BranchProps) {
  const id = useId();
  const { projection, expanded, toggle, load } = model.tree;
  const status = typeof projection === 'string' ? projection : projection.status;
  const pending = model.state === 'opening' || status === 'loading';
  const refresh = status === 'denied' ? undefined : branch.refresh;
  function update() {
    if (!pending && refresh) load(refresh);
  }
  return (
    <div className={styles['panel']}>
      <Button aria-expanded={expanded} aria-controls={id} onClick={toggle}>
        {branchTitle(projection)}
      </Button>
      <div id={id} aria-busy={pending} className={styles['panel']}>
        {expanded && (
          <>
            {refresh && (
              <Button aria-disabled={pending} onClick={update}>
                Обновить сообщество
              </Button>
            )}
            <BranchStatus branch={branch} model={model} />
          </>
        )}
      </div>
      {model.state === 'opening' && <p role="status">Открываем чат…</p>}
    </div>
  );
}

function branchTitle(projection: CommunityModel['tree']['projection']) {
  if (typeof projection === 'string' || projection.status !== 'complete') return 'Сообщество';
  return projection.root.title ?? 'Сообщество';
}

function BranchStatus({ branch, model }: BranchProps) {
  const { projection } = model.tree;
  if (typeof projection === 'string') return <p role="status">{branchMessages[projection]}</p>;
  if (projection.status !== 'complete')
    return <p role="status">{branchMessages[projection.status]}</p>;
  if (!projection.children.length) return <p role="status">В этой ветке нет доступных чатов.</p>;
  const open = branch.transition ? model.open : undefined;
  return (
    <ul className={styles['children']} aria-label="Чаты сообщества">
      {projection.children.map(({ id, title, can_open: canOpen }) => (
        <li key={id}>
          {canOpen && open ? (
            <Button aria-disabled={model.state === 'opening'} onClick={open.bind(null, id)}>
              {title ?? 'Чат без названия'}
            </Button>
          ) : (
            <span>{title ?? 'Чат без названия'} · открытие недоступно</span>
          )}
        </li>
      ))}
    </ul>
  );
}

function Avatar({ blob }: { blob: Blob | undefined }) {
  const [object, setObject] = useState<{ blob: Blob; url: string } | null>(null);
  const [failedUrl, setFailedUrl] = useState<string>();
  useLayoutEffect(() => {
    if (!blob || !['image/jpeg', 'image/png'].includes(blob.type) || blob.size === 0) return;
    const url = URL.createObjectURL(blob);
    const show = () => {
      setObject({ blob, url });
    };
    show();
    return () => {
      URL.revokeObjectURL(url);
    };
  }, [blob]);
  if (!object || object.blob !== blob || object.url === failedUrl)
    return (
      <span role="img" aria-label="Фото контакта недоступно">
        Фото недоступно
      </span>
    );
  return (
    <img
      className={styles['avatar']}
      src={object.url}
      alt="Фото контакта"
      onError={() => {
        setFailedUrl(object.url);
      }}
    />
  );
}

function StorySection({ props, heading }: { props: CommunityViewProps; heading: Heading }) {
  if (props.storyCapability === false) return <p role="status">Истории не поддерживаются.</p>;
  if (props.storyCapability === null || !props.stories)
    return <p role="status">Доступность историй неизвестна.</p>;
  return <StoryViewer input={props.stories} scope={props.scope} heading={heading} />;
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
  const list = useMemo(() => {
    if (input.list === 'loading' || input.list === null) return input.list;
    return MessageBoxStoryListResponse.safeParse(input.list).data ?? null;
  }, [input.list]);
  const model = useStories(scope, { ...input, list });
  const status = typeof list === 'object' ? (list?.status ?? 'unknown') : list;
  if (status !== 'complete') return <p role="status">{storyMessages[status]}</p>;
  return <StoryControls model={model} heading={heading} />;
}

function StoryControls({ model, heading }: StoryProps) {
  const {
    current,
    available: [first],
    select,
    notice,
  } = model;
  const message = notice === 'expired' ? 'Срок действия истории истёк.' : storyMessages.denied;
  return (
    <>
      {!first && !notice && <p role="status">Нет активных историй.</p>}
      {first && <Button onClick={select.bind(null, first)}>Открыть истории</Button>}
      {notice && <p role="status">{message}</p>}
      {current && <StoryDialog model={model} metadata={current.metadata} heading={heading} />}
    </>
  );
}

type StoryMetadata = NonNullable<StoryModel['current']>['metadata'];

interface StoryProps {
  model: StoryModel;
  heading: Heading;
}
function StoryDialog({ model, metadata, heading }: StoryProps & { metadata: StoryMetadata }) {
  const { available, index, close, select } = model;
  const steps = [
    { story: available[index - 1], label: 'Назад' },
    { story: available[index + 1], label: 'Вперёд' },
  ];
  const ref = useStoryFocus(heading);
  return (
    <Dialog open title="История" onClose={close}>
      <div ref={ref} className={styles['viewer']}>
        <StoryContent metadata={metadata} />
        <div className={styles['navigation']}>
          {steps.map(({ story, label }) => (
            <Button key={label} disabled={!story} onClick={select.bind(null, story)}>
              {label}
            </Button>
          ))}
        </div>
      </div>
    </Dialog>
  );
}

function StoryContent({ metadata }: { metadata: StoryMetadata }) {
  if (typeof metadata === 'string') return <p role="status">{storyMessages[metadata]}</p>;
  if (metadata.status !== 'available') return <p role="status">{storyMessages[metadata.status]}</p>;
  const { story, author } = metadata;
  const text = story.kind === 'text' ? story.text : story.caption;
  const placeholder = {
    text: null,
    image: 'Изображение недоступно. Доступны только сведения об истории.',
    video: 'Видео недоступно. Доступны только сведения об истории.',
  };
  return (
    <>
      {author.display_name && <p>{author.display_name}</p>}
      {text && <p className={styles['storyText']}>{text}</p>}
      {placeholder[story.kind] && <p role="status">{placeholder[story.kind]}</p>}
    </>
  );
}
