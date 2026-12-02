import type { ReactElement } from 'react';

import { CreateNoteForm } from '#features/create-note';

// Pages compose features; they hold no business logic and no data fetching of their own.
export function NotesPage(): ReactElement {
  return (
    <main>
      <h1>Notes</h1>
      <CreateNoteForm />
    </main>
  );
}
