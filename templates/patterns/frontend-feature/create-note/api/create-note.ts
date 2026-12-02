import type { CreateNoteRequest } from '@app/contracts';
import { NoteResponse } from '@app/contracts';

import { http } from '#shared/api';

export function createNote(input: CreateNoteRequest): Promise<NoteResponse> {
  return http.post('/v1/notes', input, NoteResponse);
}
