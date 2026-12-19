import { useRef, useState, type RefObject } from 'react';
import { cancellationNotice, submitMedia, type Submission } from '../api/requests';
import type { MediaDocumentDraft, VoiceComposeContext } from '..';

export type VoicePreparationLease = () => { signal: AbortSignal; finish: () => void } | null;
type VoiceDraft = Pick<MediaDocumentDraft, 'file' | 'key' | 'idempotencyKey'>;

async function runVoicePreparation(
  owner: AbortSignal | null,
  prepare: VoicePreparationLease,
  work: (signal: AbortSignal) => Promise<void>,
) {
  if (!owner || owner.aborted) return;
  const flight = prepare();
  if (!flight) return;
  try {
    await work(AbortSignal.any([flight.signal, owner]));
  } finally {
    flight.finish();
  }
}

export function useVoicePreparation(
  context: VoiceComposeContext,
  prepare: VoicePreparationLease,
  lifetime: RefObject<AbortSignal | null>,
): {
  state: Submission | null;
  setState: (submission: Submission | null) => void;
  upload: (draft: VoiceDraft) => Promise<void>;
  discard: (draft: VoiceDraft) => Promise<void>;
} {
  const [state, setState] = useState<Submission | null>(null);
  const preparing = useRef<{ key: string; abort: AbortController } | null>(null);
  function upload(draft: VoiceDraft) {
    return runVoicePreparation(lifetime.current, prepare, async (signal) => {
      const attempt = { key: draft.key, abort: new AbortController() };
      preparing.current = attempt;
      setState({ key: draft.key, phase: 'busy', uploadId: null, notice: 'Готовим запись…' });
      const result = await submitMedia(
        { context },
        {
          draft,
          signal: AbortSignal.any([signal, attempt.abort.signal]),
          kind: 'voice',
          uploadId: null,
        },
      );
      if (preparing.current !== attempt) return;
      preparing.current = null;
      if (!signal.aborted) setState(result);
    });
  }
  function discard(draft: VoiceDraft) {
    const attempt = preparing.current;
    const owner = lifetime.current;
    if (attempt?.key === draft.key && owner && !owner.aborted) {
      preparing.current = null;
      attempt.abort.abort();
      setState(null);
      return cancellationNotice(context, draft.key, owner).then(() => undefined);
    }
    if (state?.key !== draft.key) return Promise.resolve();
    return runVoicePreparation(lifetime.current, prepare, async (signal) => {
      const notice = await cancellationNotice(context, draft.key, signal);
      if (!signal.aborted) setState({ ...state, notice });
    });
  }
  return { state, setState, upload, discard };
}
