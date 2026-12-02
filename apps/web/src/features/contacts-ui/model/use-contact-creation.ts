import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { RefObject } from 'react';
import { useMutation } from '@tanstack/react-query';
import { HttpFailure } from '#shared/api';
import { createContact } from '../api/requests';
import type { NewContact, CreatedContact } from '../api/requests';
import {
  acceptCreatedContact,
  isLive,
  localSignal,
  observeFailure,
  requireCreation,
} from './contact-request-state';
import type { ContactInputs } from './contact-request-state';

interface CreateAttempt {
  readonly contact: NewContact;
  readonly intent: number;
  readonly lifetime: number;
  readonly signal: AbortSignal;
}

// Freeze caller-owned phone arrays before TanStack schedules the mutation.
function captureAttempt(input: ContactInputs, contact: NewContact): CreateAttempt {
  const snapshot = Object.freeze({
    displayName: contact.displayName,
    phones: Object.freeze([...contact.phones]),
  });
  return Object.freeze({
    contact: snapshot,
    intent: input.lane.current.intent,
    lifetime: input.lifetime,
    signal: localSignal(input),
  });
}

function requireAttempt(input: ContactInputs, attempt: CreateAttempt): void {
  if (
    attempt.signal.aborted ||
    attempt.lifetime !== input.requestLifetime.getSnapshot().generation
  ) {
    throw new HttpFailure('cancelled');
  }
  requireCreation(input, attempt.intent);
}

async function executeCreation(
  owner: RefObject<ContactInputs>,
  attempt: CreateAttempt,
  outcomes: { uncertain: () => void; known: () => void },
): Promise<CreatedContact> {
  try {
    requireAttempt(owner.current, attempt);
    const contact = await createContact(owner.current.access, attempt.contact, attempt.signal);
    if (isLive(owner.current) && attempt.lifetime === owner.current.lifetime) {
      owner.current.lane.current.completedCreate = true;
      outcomes.known();
    }
    requireAttempt(owner.current, attempt);
    return contact;
  } catch (error) {
    observeFailure(owner.current, error);
    throw error;
  }
}

function unknownCreateOutcome(error: unknown): boolean {
  if (!(error instanceof HttpFailure)) return false;
  if (error.kind === 'network' || error.kind === 'protocol') return true;
  return (
    error.code === 'COMMAND_OUTCOME_UNKNOWN' || (error.status !== undefined && error.status >= 500)
  );
}

function useCreationPrivacy(
  input: ContactInputs,
  reset: () => void,
  key: readonly unknown[],
): void {
  useLayoutEffect(() => {
    const clear = () => {
      reset();
      const cache = input.client.getMutationCache();
      for (const entry of cache.findAll({ mutationKey: key, exact: true })) cache.remove(entry);
    };
    if (input.closed) clear();
    return clear;
  }, [input.client, input.closed, key, reset]);
}

function useCreationMutation(
  input: ContactInputs,
  outcomes: { uncertain: () => void; known: () => void },
) {
  const owner = useRef(input);
  useLayoutEffect(() => {
    owner.current = input;
  });
  const key = useMemo(() => [...input.prefix, 'create'], [input.prefix]);
  const mutation = useMutation<CreatedContact, HttpFailure, CreateAttempt>({
    mutationKey: key,
    retry: false,
    mutationFn: (attempt) => executeCreation(owner, attempt, outcomes),
    onSuccess: (contact, attempt) => {
      requireAttempt(owner.current, attempt);
      acceptCreatedContact(owner.current, contact.metadata.id);
    },
    onError: (error) => {
      if (isLive(owner.current) && unknownCreateOutcome(error)) {
        owner.current.lane.current.uncertainCreate = true;
        outcomes.uncertain();
      }
    },
    onSettled: () => {
      owner.current.lane.current.pendingCreate = false;
    },
  });
  useCreationPrivacy(input, mutation.reset, key);
  return mutation;
}

export type ContactCreationState = Readonly<{
  submit: (contact: NewContact) => void;
  begin: () => boolean;
  uncertain: boolean;
  formKey: number;
  pending: boolean;
  succeeded: boolean;
  error: HttpFailure | null;
}>;

export function useContactCreation(input: ContactInputs): ContactCreationState {
  const [uncertain, setUncertain] = useState(false);
  const [formKey, setFormKey] = useState(0);
  const [completed, setCompleted] = useState(false);
  const { lane: laneRef } = input;
  const mutation = useCreationMutation(input, {
    uncertain: () => {
      setUncertain(true);
    },
    known: () => {
      setCompleted(true);
    },
  });
  function submit(contact: NewContact): void {
    if (
      !isLive(input) ||
      input.lane.current.pendingCreate ||
      input.lane.current.uncertainCreate ||
      input.lane.current.completedCreate
    )
      return;
    const attempt = captureAttempt(input, contact);
    laneRef.current.pendingCreate = true;
    mutation.mutate(attempt);
  }
  function begin(): boolean {
    if (!isLive(input) || input.lane.current.pendingCreate || input.lane.current.uncertainCreate)
      return false;
    laneRef.current.completedCreate = false;
    setCompleted(false);
    mutation.reset();
    setFormKey((value) => value + 1);
    return true;
  }
  return {
    submit,
    begin,
    uncertain,
    formKey,
    pending: mutation.isPending,
    succeeded: completed,
    error: mutation.error,
  };
}
