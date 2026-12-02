import { useLayoutEffect, useRef, type RefObject, type SyntheticEvent } from 'react';
import type { EditorInput } from '..';

export interface DraftSelection {
  revision: symbol;
  start: number;
  end: number;
  direction: 'forward' | 'backward' | 'none';
}

export interface DraftSelectionSource {
  draft: EditorInput['draft'];
  savedRef: RefObject<DraftSelection | null>;
}

interface TextareaSelection {
  ref: RefObject<HTMLTextAreaElement | null>;
  onSelect: (event: SyntheticEvent<HTMLTextAreaElement>) => void;
}

function rangeOf(node: HTMLTextAreaElement, revision: symbol): DraftSelection {
  return {
    revision,
    start: node.selectionStart,
    end: node.selectionEnd,
    direction: node.selectionDirection,
  };
}

export function useDraftSelection({ draft, savedRef }: DraftSelectionSource): TextareaSelection {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const node = textareaRef.current;
    if (!node || !draft) return;
    const range = savedRef.current;
    if (range?.revision === draft.revision)
      node.setSelectionRange(range.start, range.end, range.direction);
    return () => {
      if (node.value === draft.text) savedRef.current = rangeOf(node, draft.revision);
    };
  }, [draft, savedRef]);
  function remember({ currentTarget }: SyntheticEvent<HTMLTextAreaElement>): void {
    if (currentTarget.value === draft?.text)
      savedRef.current = rangeOf(currentTarget, draft.revision);
  }
  return { ref: textareaRef, onSelect: remember };
}
