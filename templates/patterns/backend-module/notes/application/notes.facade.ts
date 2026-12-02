import type { NoteView } from './note.view.js';

/**
 * What OTHER modules may ask this module. Exported from index.ts.
 * When the module becomes a microservice, an `HttpNotesFacade` replaces `LocalNotesFacade`;
 * callers do not change.
 */
export abstract class NotesFacade {
  abstract getNote(id: string): Promise<NoteView>;
}
