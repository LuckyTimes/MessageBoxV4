import { Injectable } from '@nestjs/common';

import { Clock } from '#shared/application/clock';
import { IdGenerator } from '#shared/application/id-generator';

import { Note } from '../domain/note.entity.js';
import { NoteRepository } from '../domain/note.repository.js';
import { type NoteView, toNoteView } from './note.view.js';

export type CreateNoteInput = {
  readonly title: string;
  readonly body: string;
};

// Injected classes are VALUE imports (NoteRepository, Clock, IdGenerator) — required for DI metadata.
@Injectable()
export class CreateNoteUseCase {
  constructor(
    private readonly notes: NoteRepository,
    private readonly ids: IdGenerator,
    private readonly clock: Clock,
  ) {}

  async execute(input: CreateNoteInput): Promise<NoteView> {
    const note = Note.create({
      id: this.ids.next(),
      title: input.title,
      body: input.body,
      now: this.clock.now(),
    });
    await this.notes.save(note);
    return toNoteView(note);
  }
}
