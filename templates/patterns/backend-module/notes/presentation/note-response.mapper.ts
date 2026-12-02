import type { NoteResponse } from '@app/contracts';

import type { NoteView } from '../application/note.view.js';

export function toNoteResponse(view: NoteView): NoteResponse {
  return {
    id: view.id,
    title: view.title,
    body: view.body,
    createdAt: view.createdAt.toISOString(),
    updatedAt: view.updatedAt.toISOString(),
  };
}
