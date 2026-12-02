import { Injectable } from '@nestjs/common';

import { GetNoteUseCase } from './get-note.use-case.js';
import type { NoteView } from './note.view.js';
import type { NotesFacade } from './notes.facade.js';

/** In-process implementation of the facade: delegates to use cases. */
@Injectable()
export class LocalNotesFacade implements NotesFacade {
  constructor(private readonly getNoteUseCase: GetNoteUseCase) {}

  getNote(id: string): Promise<NoteView> {
    return this.getNoteUseCase.execute(id);
  }
}
