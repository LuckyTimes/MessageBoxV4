import { useState } from 'react';
import { ContactsView } from '#features/contacts-ui';
import type { WorkspaceScope } from '#features/full-iframe-ui';
import { Button, Dialog } from '#shared/ui';

export function Contacts({
  scope,
  revoke,
}: {
  scope: WorkspaceScope;
  revoke: () => void;
}): React.JSX.Element {
  const [creating, open] = useState(false);
  const access = { scope, credentials: scope.cabinet.credentials(), onAccessLost: revoke };
  function onOpenSubject(id: string) {
    if (!scope.signal.aborted) window.location.hash = 'messages/' + id;
  }
  return (
    <ContactsView
      {...{ access, onOpenSubject }}
      newTalk={
        <>
          <Button
            onClick={() => {
              open(true);
            }}
          >
            Новый разговор
          </Button>
          <Dialog
            open={creating}
            title="Новый разговор"
            onClose={() => {
              open(false);
            }}
          >
            {creating && <ContactsView mode="new-talk" {...{ access, onOpenSubject }} />}
          </Dialog>
        </>
      }
    />
  );
}
