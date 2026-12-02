import { useId, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import type { QueryClient } from '@tanstack/react-query';
import { HttpFailure } from '#shared/api';
import type { AccessScope } from '#shared/api';
import type { ContactsAccess } from '../api/requests';

type LifetimeSnapshot = Readonly<{ active: boolean; generation: number }>;

class ContactRequestLifetime {
  private readonly scope: AccessScope;
  private readonly listeners = new Set<() => void>();
  private readonly serverSnapshot: LifetimeSnapshot = Object.freeze({
    active: false,
    generation: 0,
  });
  private snapshot: LifetimeSnapshot = this.serverSnapshot;
  private controller: AbortController | null = null;

  constructor(scope: AccessScope) {
    this.scope = scope;
  }

  getSnapshot = (): LifetimeSnapshot => this.snapshot;
  getServerSnapshot = (): LifetimeSnapshot => this.serverSnapshot;
  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  open(): void {
    this.controller?.abort();
    const active = !this.scope.signal.aborted;
    this.controller = active ? new AbortController() : null;
    this.snapshot = Object.freeze({ active, generation: this.snapshot.generation + 1 });
    this.publish();
  }

  close(): void {
    this.controller?.abort();
    this.controller = null;
    this.snapshot = Object.freeze({ active: false, generation: this.snapshot.generation + 1 });
    this.publish();
  }

  signal(): AbortSignal {
    if (!this.snapshot.active || !this.controller || this.scope.signal.aborted) {
      throw new HttpFailure('cancelled');
    }
    return this.controller.signal;
  }

  private publish(): void {
    for (const listener of [...this.listeners]) listener();
  }
}

interface RequestLane {
  lost: boolean;
  query: string;
  selectedId: string | null;
  queryGeneration: number;
  selectionGeneration: number;
  intent: number;
  pendingCreate: boolean;
  uncertainCreate: boolean;
  completedCreate: boolean;
}

type ContactSelectors = Readonly<{
  query: string;
  setQuery: Dispatch<SetStateAction<string>>;
  selectedId: string | null;
  setSelectedId: Dispatch<SetStateAction<string | null>>;
  revision: number;
  setRevision: Dispatch<SetStateAction<number>>;
  selectedRevision: number;
  setSelectedRevision: Dispatch<SetStateAction<number>>;
  closed: boolean;
  setClosed: Dispatch<SetStateAction<boolean>>;
  expired: boolean;
  setExpired: Dispatch<SetStateAction<boolean>>;
}>;

export type ContactInputs = ContactSelectors &
  Readonly<{
    access: ContactsAccess;
    client: QueryClient;
    prefix: readonly string[];
    lane: RefObject<RequestLane>;
    requestLifetime: ContactRequestLifetime;
    lifetime: number;
    active: boolean;
  }>;

function useContactSelectors(): ContactSelectors {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [revision, setRevision] = useState(0);
  const [selectedRevision, setSelectedRevision] = useState(0);
  const [closed, setClosed] = useState(false);
  const [expired, setExpired] = useState(false);
  return {
    query,
    setQuery,
    selectedId,
    setSelectedId,
    revision,
    setRevision,
    selectedRevision,
    setSelectedRevision,
    closed,
    setClosed,
    expired,
    setExpired,
  };
}

function useContactLifetime(
  scope: AccessScope,
  client: QueryClient,
  prefix: readonly string[],
): Readonly<{ owner: ContactRequestLifetime; snapshot: LifetimeSnapshot }> {
  const [owner] = useState(() => new ContactRequestLifetime(scope));
  const snapshot = useSyncExternalStore(
    owner.subscribe,
    owner.getSnapshot,
    owner.getServerSnapshot,
  );
  useLayoutEffect(() => {
    owner.open();
    return () => {
      owner.close();
      client.removeQueries({ queryKey: prefix });
    };
  }, [owner, client, prefix]);
  return { owner, snapshot };
}

export function useContactInputs(access: ContactsAccess): ContactInputs {
  const client = useQueryClient();
  const instance = useId();
  const prefix = useMemo(
    () => [access.scope.identity, 'contacts', instance],
    [access.scope.identity, instance],
  );
  const selectors = useContactSelectors();
  const lane = useRef<RequestLane>({
    lost: false,
    query: '',
    selectedId: null,
    queryGeneration: 0,
    selectionGeneration: 0,
    intent: 0,
    pendingCreate: false,
    uncertainCreate: false,
    completedCreate: false,
  });
  const lifetime = useContactLifetime(access.scope, client, prefix);
  return {
    ...selectors,
    access,
    client,
    prefix,
    lane,
    requestLifetime: lifetime.owner,
    lifetime: lifetime.snapshot.generation,
    active: lifetime.snapshot.active,
  };
}

export function isLive(input: ContactInputs): boolean {
  const snapshot = input.requestLifetime.getSnapshot();
  return (
    snapshot.active &&
    !input.lane.current.lost &&
    !input.access.scope.signal.aborted &&
    input.lifetime === snapshot.generation
  );
}

export function localSignal(input: ContactInputs, signal?: AbortSignal): AbortSignal {
  if (!isLive(input)) throw new HttpFailure('cancelled');
  const local = input.requestLifetime.signal();
  return signal ? AbortSignal.any([signal, local]) : local;
}

export function isListCurrent(input: ContactInputs, generation: number): boolean {
  return (
    isLive(input) &&
    input.query === input.lane.current.query &&
    generation === input.lane.current.queryGeneration
  );
}

export function requireList(input: ContactInputs, generation: number): void {
  if (!isListCurrent(input, generation)) throw new HttpFailure('cancelled');
}

export function requireDetails(input: ContactInputs, generation: number): void {
  if (
    !isLive(input) ||
    input.selectedId !== input.lane.current.selectedId ||
    generation !== input.lane.current.selectionGeneration
  )
    throw new HttpFailure('cancelled');
}

export function requireCreation(input: ContactInputs, intent: number): void {
  if (!isLive(input) || intent !== input.lane.current.intent) throw new HttpFailure('cancelled');
}

export function observeFailure(input: ContactInputs, error: unknown): void {
  if (!(error instanceof HttpFailure) || error.status !== 401 || !isLive(input)) return;
  input.lane.current.lost = true;
  input.lane.current.intent += 1;
  input.requestLifetime.close();
  input.setClosed(true);
  input.setSelectedId(null);
  input.client.removeQueries({ queryKey: input.prefix });
  input.access.onAccessLost();
}

export function selectContact(input: ContactInputs, id: string | null): void {
  input.lane.current.selectedId = id;
  input.lane.current.selectionGeneration += 1;
  input.lane.current.intent += 1;
  input.setSelectedId(id);
  input.setSelectedRevision((value) => value + 1);
}

export function searchContacts(input: ContactInputs, query: string): void {
  if (query === input.lane.current.query) return;
  input.lane.current.query = query;
  input.lane.current.queryGeneration += 1;
  input.setQuery(query);
  input.setRevision((value) => value + 1);
  input.setExpired(false);
  selectContact(input, null);
}

export function restartContacts(input: ContactInputs): void {
  input.lane.current.queryGeneration += 1;
  input.setRevision((value) => value + 1);
  input.setExpired(false);
  selectContact(input, null);
}

export function acceptCreatedContact(input: ContactInputs, id: string): void {
  input.lane.current.queryGeneration += 1;
  input.setRevision((value) => value + 1);
  input.setExpired(false);
  selectContact(input, id);
}
