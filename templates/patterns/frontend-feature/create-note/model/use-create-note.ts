import type { CreateNoteRequest, NoteResponse } from '@app/contracts';
import { type UseMutationResult, useMutation, useQueryClient } from '@tanstack/react-query';

import { queryKeys } from '#shared/api';

import { createNote } from '../api/create-note';

// Requires `notes: ['notes'] as const` in shared/api/query-keys.ts.
export function useCreateNote(): UseMutationResult<NoteResponse, Error, CreateNoteRequest> {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: createNote,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: queryKeys.notes }),
  });
}
