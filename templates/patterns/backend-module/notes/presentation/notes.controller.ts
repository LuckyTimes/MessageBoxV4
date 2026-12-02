import { Body, Controller, Get, Param, Post } from '@nestjs/common';

import { CreateNoteRequest, NoteId, type NoteResponse } from '@app/contracts';
import { ZodValidationPipe } from '#platform/http/zod-validation.pipe';

import { CreateNoteUseCase } from '../application/create-note.use-case.js';
import { GetNoteUseCase } from '../application/get-note.use-case.js';
import { toNoteResponse } from './note-response.mapper.js';

// Thin: parse → one use case → map. Domain errors are mapped by DomainExceptionFilter.
// Routes: POST /api/v1/notes, GET /api/v1/notes/:id
@Controller('notes')
export class NotesController {
  constructor(
    private readonly createNote: CreateNoteUseCase,
    private readonly getNote: GetNoteUseCase,
  ) {}

  @Post()
  async create(
    @Body(new ZodValidationPipe(CreateNoteRequest)) body: CreateNoteRequest,
  ): Promise<NoteResponse> {
    return toNoteResponse(await this.createNote.execute(body));
  }

  @Get(':id')
  async findOne(@Param('id', new ZodValidationPipe(NoteId)) id: NoteId): Promise<NoteResponse> {
    return toNoteResponse(await this.getNote.execute(id));
  }
}
