import { useCallback, useId, useRef, type ReactElement, type ReactNode } from 'react';
import type { FreshnessModel, FreshnessSnapshot } from '../model/use-state';
import styles from './View.module.css';

export type ViewProps<T> = Readonly<{
  model: FreshnessModel<T>;
  children: (snapshot: FreshnessSnapshot<T>) => ReactNode;
}>;

const messages = {
  loading: 'Проверяем доступ к рабочей области.',
  current: 'Данные актуальны.',
  stale: 'Данные устарели. Изменения недоступны до обновления.',
  denied: 'Доступ отозван. Откройте рабочую область после повторной авторизации.',
  expired: 'Срок действия доступа истёк. Войдите снова.',
} as const;

function statusMessage<T>({ status, hasError, isRefreshing }: FreshnessModel<T>): string {
  if (status === 'stale' && isRefreshing) return 'Обновляем данные. Изменения временно недоступны.';
  if (hasError) return 'Не удалось обновить данные. Изменения недоступны до обновления.';
  return messages[status];
}

export function View<T>({ model, children }: ViewProps<T>): ReactElement {
  const heading = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const isStale = model.status === 'stale';
  const isClosed = model.status === 'denied' || model.status === 'expired';

  const restoreFocusOnRemoval = useCallback((element: HTMLElement | null) => {
    if (!element) return;
    return () => {
      if (element.contains(document.activeElement)) heading.current?.focus();
    };
  }, []);

  return (
    <section aria-labelledby={titleId} className={styles['region']}>
      <h2 id={titleId} ref={heading} tabIndex={-1} className={styles['heading']}>
        Доступ к рабочей области
      </h2>
      {!isClosed && (
        <button
          ref={restoreFocusOnRemoval}
          type="button"
          className={styles['refresh']}
          aria-disabled={model.isRefreshing}
          onClick={model.isRefreshing ? undefined : model.refresh}
        >
          Обновить данные
        </button>
      )}
      <p role="status">{statusMessage(model)}</p>
      {model.snapshot && (
        <div
          className={styles['protected']}
          ref={restoreFocusOnRemoval}
          inert={isStale}
          hidden={isStale && !model.isRefreshing}
        >
          {children(model.snapshot)}
        </div>
      )}
    </section>
  );
}
