import type { ReactElement } from 'react';
import { Button, State } from '#shared/ui';
import type { OutcomeFeedback } from '../model/use-session-attempt';

export function DeletionOutcome({ busy, message, read }: OutcomeFeedback): ReactElement {
  return (
    <div>
      <State kind={busy ? 'loading' : 'uncertain'} message={message} />
      {read && (
        <Button variant="secondary" busy={busy} onClick={read}>
          Проверить исход удаления
        </Button>
      )}
    </div>
  );
}
