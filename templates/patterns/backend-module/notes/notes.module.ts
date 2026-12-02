import { Module } from '@nestjs/common';

import { CreateNoteUseCase } from './application/create-note.use-case.js';
import { GetNoteUseCase } from './application/get-note.use-case.js';
import { LocalNotesFacade } from './application/local-notes.facade.js';
import { NotesFacade } from './application/notes.facade.js';
import { NoteRepository } from './domain/note.repository.js';
import { DrizzleNoteRepository } from './infrastructure/persistence/drizzle-note.repository.js';
import { NotesController } from './presentation/notes.controller.js';

// Wiring only: ports (abstract classes) → adapters.
@Module({
  controllers: [NotesController],
  providers: [
    CreateNoteUseCase,
    GetNoteUseCase,
    { provide: NoteRepository, useClass: DrizzleNoteRepository },
    { provide: NotesFacade, useClass: LocalNotesFacade },
  ],
  exports: [NotesFacade],
})
export class NotesModule {}
