import { Button } from '#shared/ui';
import {
  useId,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type RefObject,
  type JSX,
} from 'react';
import { useCommunity } from '../model/use-state';
import { PrivateVisual, type CommunityBranch, type CommunityViewProps } from '../index';
import styles from './View.module.css';
import { StorySection } from './StorySection';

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
          {!props.branch && props.communityCapability !== undefined && (
            <p role="status">{communityAvailability(props.communityCapability)}</p>
          )}
          {props.chatKind === 'direct' && (
            <PrivateVisual blob={props.privateAvatar} label="Фото контакта" kind="image" avatar />
          )}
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

function communityAvailability(capability: boolean | null) {
  if (capability === false) return branchMessages.unsupported;
  if (capability === true) return 'Обновление сообщества временно недоступно.';
  return branchMessages.unknown;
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
