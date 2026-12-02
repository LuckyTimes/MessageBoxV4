import type { Note } from '../domain/note.entity.js';

/** Read model returned by use cases and the facade. Plain data, no behavior. */
export type NoteView = {
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
};

export function toNoteView(note: Note): NoteView {
  return note.toSnapshot();
}
