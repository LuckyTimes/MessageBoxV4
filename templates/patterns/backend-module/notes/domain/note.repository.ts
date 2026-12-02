import type { Note } from './note.entity.js';

/**
 * Port. Abstract class (not interface) so it doubles as the NestJS DI token.
 * Only the methods the use cases need — no generic CRUD base.
 */
export abstract class NoteRepository {
  abstract findById(id: string): Promise<Note | null>;
  abstract save(note: Note): Promise<void>;
}
