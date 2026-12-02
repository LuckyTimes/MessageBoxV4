// Goes to packages/contracts/src/notes.ts and is re-exported from src/index.ts.
import { z } from 'zod';

export const NoteId = z.uuid();
export type NoteId = z.infer<typeof NoteId>;

export const CreateNoteRequest = z.object({
  title: z.string().trim().min(1).max(200),
  body: z.string().max(10_000).default(''),
});
export type CreateNoteRequest = z.infer<typeof CreateNoteRequest>;

export const NoteResponse = z.object({
  id: NoteId,
  title: z.string(),
  body: z.string(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type NoteResponse = z.infer<typeof NoteResponse>;
