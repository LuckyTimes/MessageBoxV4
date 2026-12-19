import { useId, useLayoutEffect, useRef } from 'react';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';
import type { InfiniteData, UseQueryResult, UseMutationResult } from '@tanstack/react-query';
import { MessageBoxConversationResolveRequest } from '@app/contracts';
import type {
  MessageBoxConversationResolveResponse,
  MessageBoxResolveAccountsResponse,
} from '@app/contracts';
import { HttpFailure } from '#shared/api';
import {
  listContacts,
  listResolveAccounts,
  readContact,
  resolveConversation,
} from '../api/requests';
import type {
  ContactCard,
  ContactDetails,
  ContactPage,
  ContactsAccess,
  NewContact,
  ResolveAccount,
} from '../api/requests';
import {
  isLive,
  isListCurrent,
  localSignal,
  observeFailure,
  requireDetails,
  requireList,
  restartContacts,
  searchContacts,
  selectContact,
  useContactInputs,
} from './contact-request-state';
import type { ContactInputs } from './contact-request-state';
import { useContactCreation } from './use-contact-creation';

export type ContactsState = Readonly<{
  query: string;
  selectedId: string | null;
  closed: boolean;
  expired: boolean;
  items: readonly ContactCard[];
  listPending: boolean;
  listError: HttpFailure | null;
  loadingMore: boolean;
  hasMore: boolean;
  details: ContactDetails | undefined;
  detailsPending: boolean;
  detailsError: HttpFailure | null;
  search: (query: string) => void;
  select: (id: string | null) => void;
  restart: () => void;
  loadMore: () => void;
  beginCreate: () => boolean;
  submit: (contact: NewContact) => void;
  uncertain: boolean;
  createFormKey: number;
  creating: boolean;
  creationSucceeded: boolean;
  creationError: HttpFailure | null;
}>;

function useContactList(input: ContactInputs) {
  const generation = input.revision;
  return useInfiniteQuery<
    ContactPage,
    HttpFailure,
    InfiniteData<ContactPage>,
    readonly unknown[],
    string | null
  >({
    queryKey: [...input.prefix, 'list', input.lifetime, input.query, input.revision],
    initialPageParam: null,
    enabled: input.active && !input.closed && !input.expired,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    getNextPageParam: (page) => page.nextCursor,
    queryFn: async ({ signal, pageParam }) => {
      try {
        requireList(input, generation);
        const page = await listContacts(
          input.access,
          input.query,
          pageParam,
          localSignal(input, signal),
        );
        requireList(input, generation);
        return page;
      } catch (error) {
        observeFailure(input, error);
        if (
          isListCurrent(input, generation) &&
          error instanceof HttpFailure &&
          error.code === 'CURSOR_EXPIRED'
        ) {
          input.setExpired(true);
          selectContact(input, null);
        }
        throw error;
      }
    },
  });
}

function useContactDetails(input: ContactInputs) {
  const generation = input.selectedRevision;
  return useQuery<ContactDetails, HttpFailure>({
    queryKey: [
      ...input.prefix,
      'details',
      input.lifetime,
      input.selectedId,
      input.selectedRevision,
    ],
    enabled: input.active && !input.closed && input.selectedId !== null,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      try {
        requireDetails(input, generation);
        if (input.selectedId === null) throw new HttpFailure('cancelled');
        const contact = await readContact(
          input.access,
          input.selectedId,
          localSignal(input, signal),
        );
        requireDetails(input, generation);
        return contact;
      } catch (error) {
        observeFailure(input, error);
        throw error;
      }
    },
  });
}

function uniqueContacts(pages: readonly ContactPage[] | undefined): readonly ContactCard[] {
  const contacts = new Map<string, ContactCard>();
  for (const page of pages ?? []) {
    for (const contact of page.items) contacts.set(contact.metadata.id, contact);
  }
  return [...contacts.values()];
}

export function useContactsState(access: ContactsAccess): ContactsState {
  const input = useContactInputs(access);
  const list = useContactList(input);
  const details = useContactDetails(input);
  const creation = useContactCreation(input);
  function loadMore(): void {
    if (!isLive(input) || input.expired || !list.hasNextPage || list.isFetching) return;
    void list.fetchNextPage({ cancelRefetch: false, throwOnError: false });
  }
  return {
    query: input.query,
    selectedId: input.selectedId,
    closed: input.closed,
    expired: input.expired,
    items: input.expired ? [] : uniqueContacts(list.data?.pages),
    listPending: list.isPending,
    listError: list.error,
    loadingMore: list.isFetchingNextPage,
    hasMore: list.hasNextPage,
    details: details.data,
    detailsPending: details.isFetching,
    detailsError: details.error,
    search: (query: string) => {
      searchContacts(input, query);
    },
    select: (id: string | null) => {
      selectContact(input, id);
    },
    restart: () => {
      restartContacts(input);
    },
    loadMore,
    beginCreate: creation.begin,
    submit: creation.submit,
    uncertain: creation.uncertain,
    createFormKey: creation.formKey,
    creating: creation.pending,
    creationSucceeded: creation.succeeded,
    creationError: creation.error,
  };
}

function checkResolveAccess(access: ContactsAccess, error: unknown): void {
  if (!access.scope.signal.aborted && error instanceof HttpFailure && error.status === 401)
    access.onAccessLost();
}

export function useResolveAccounts(
  access: ContactsAccess,
): UseQueryResult<MessageBoxResolveAccountsResponse> {
  const instance = useId();
  return useQuery({
    queryKey: [access.scope.identity, 'resolve-accounts', instance],
    gcTime: 0,
    retry: false,
    refetchOnWindowFocus: false,
    queryFn: async ({ signal }) => {
      try {
        return await listResolveAccounts(access, signal);
      } catch (error) {
        if (!signal.aborted) checkResolveAccess(access, error);
        throw error;
      }
    },
  });
}

type ResolveAttempt = Readonly<{ body: MessageBoxConversationResolveRequest; signal: AbortSignal }>;
type ResolveState = Readonly<{
  result: UseMutationResult<MessageBoxConversationResolveResponse, Error, ResolveAttempt>;
  submit: (fields: FormData) => boolean;
}>;

function parseResolveAddress(accountId: string, fields: FormData) {
  const value = fields.get('address');
  return MessageBoxConversationResolveRequest.safeParse({
    accountId,
    address: { kind: fields.get('kind'), value: typeof value === 'string' ? value.trim() : value },
  });
}

export function useResolveAddress(access: ContactsAccess, account: ResolveAccount): ResolveState {
  const instance = useId();
  const controller = useRef<AbortController | null>(null);
  useLayoutEffect(() => () => controller.current?.abort(), []);
  const result = useMutation({
    mutationKey: [access.scope.identity, 'resolve-conversation', instance],
    gcTime: 0,
    retry: false,
    mutationFn: async ({ body, signal }: ResolveAttempt) => {
      try {
        return await resolveConversation(access, body, signal);
      } catch (error) {
        if (!signal.aborted) checkResolveAccess(access, error);
        throw error;
      }
    },
  });
  function submit(fields: FormData): boolean {
    const request = parseResolveAddress(account.id, fields);
    if (!request.success || !account.addressKinds.includes(request.data.address.kind)) return false;
    const body = request.data;
    if (access.scope.signal.aborted || controller.current) return true;
    const attempt = new AbortController();
    controller.current = attempt;
    result.mutate(
      { body, signal: attempt.signal },
      {
        onSettled: () => {
          controller.current = null;
        },
      },
    );
    return true;
  }
  return { result, submit };
}
