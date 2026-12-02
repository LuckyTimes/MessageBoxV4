import { Note } from '../../domain/note.entity.js';
import type { NoteRow } from './note.table.js';

// Rows never leave infrastructure: map at the boundary.
export function toNote(row: NoteRow): Note {
  return Note.restore(row);
}

export function toNoteRow(note: Note): NoteRow {
  return note.toSnapshot();
}
