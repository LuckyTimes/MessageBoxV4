import { useLayoutEffect, useRef, type RefObject, type UIEvent } from 'react';

interface Anchor {
  key: string;
  offset: number;
}

export interface TimelineScrollPosition {
  accessRevision: number;
  anchors: readonly Anchor[];
}

export type TimelineScrollRef = RefObject<TimelineScrollPosition | null>;

const entrySelector = '[data-timeline-entry]';

function anchorsIn(viewport: HTMLElement): Anchor[] {
  const { top, bottom } = viewport.getBoundingClientRect();
  return [...viewport.querySelectorAll<HTMLElement>(entrySelector)].flatMap((entry) => {
    const key = entry.dataset['timelineEntry'];
    const rect = entry.getBoundingClientRect();
    return key && rect.bottom > top && rect.top < bottom ? [{ key, offset: rect.top - top }] : [];
  });
}

function restore(viewport: HTMLElement, anchors: readonly Anchor[]): boolean {
  const entries = new Map(
    [...viewport.querySelectorAll<HTMLElement>(entrySelector)].map((entry) => [
      entry.dataset['timelineEntry'],
      entry,
    ]),
  );
  const available = anchors.filter(({ key }) => entries.has(key));
  const anchor = available.find(({ offset }) => offset >= 0) ?? available[0];
  const entry = anchor && entries.get(anchor.key);
  if (!anchor || !entry) return false;
  const shift =
    entry.getBoundingClientRect().top - viewport.getBoundingClientRect().top - anchor.offset;
  if (Math.abs(shift) > 0.5) viewport.scrollBy({ top: shift });
  return true;
}

interface ScrollAnchor {
  ref: RefObject<HTMLDivElement | null>;
  onScroll: (event: UIEvent<HTMLDivElement>) => void;
}

export function useScrollAnchor(
  rows: readonly unknown[],
  positionRef: TimelineScrollRef,
  accessRevision: number,
): ScrollAnchor {
  const ref = useRef<HTMLDivElement>(null);
  const positioned = useRef(false);
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node || !rows.length) return;
    const entries = node.querySelectorAll(entrySelector);
    const reposition = (): void => {
      if (!node.clientHeight) return;
      const saved = positionRef.current;
      const restored = saved?.accessRevision === accessRevision && restore(node, saved.anchors);
      if (!restored && !positioned.current) node.scrollTo({ top: node.scrollHeight });
      positioned.current = true;
      positionRef.current = { accessRevision, anchors: anchorsIn(node) };
    };
    reposition();
    const observer = new ResizeObserver(reposition);
    observer.observe(node);
    for (const entry of entries) observer.observe(entry);
    return () => {
      observer.disconnect();
    };
  }, [rows, positionRef, accessRevision]);
  return {
    ref,
    onScroll: ({ currentTarget }: UIEvent<HTMLDivElement>) => {
      if (currentTarget.clientHeight)
        positionRef.current = { accessRevision, anchors: anchorsIn(currentTarget) };
    },
  };
}

export function onScreen(node: Element, viewport: HTMLElement): boolean {
  const row = node.getBoundingClientRect();
  const clip = viewport.getBoundingClientRect();
  return (
    Math.max(row.top, clip.top, 0) < Math.min(row.bottom, clip.bottom, window.innerHeight) &&
    Math.max(row.left, clip.left, 0) < Math.min(row.right, clip.right, window.innerWidth) &&
    getComputedStyle(node).visibility === 'visible'
  );
}

export function activeViewport(): boolean {
  return (
    document.visibilityState === 'visible' &&
    document.hasFocus() &&
    !document.querySelector('dialog[open]')
  );
}
