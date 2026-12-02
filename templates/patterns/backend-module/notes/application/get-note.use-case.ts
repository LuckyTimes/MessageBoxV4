import { Injectable } from '@nestjs/common';

import { NoteNotFoundError } from '../domain/note.errors.js';
import { NoteRepository } from '../domain/note.repository.js';
import { type NoteView, toNoteView } from './note.view.js';

@Injectable()
export class GetNoteUseCase {
  constructor(private readonly notes: NoteRepository) {}

  async execute(id: string): Promise<NoteView> {
    const note = await this.notes.findById(id);
    if (!note) {
      throw new NoteNotFoundError(id);
    }
    return toNoteView(note);
  }
}
