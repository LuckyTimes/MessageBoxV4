import { useLayoutEffect } from 'react';
import { isOriginalSelection, useSendRecovery } from '#features/composer-ui';
import type {
  ComposerAccess,
  ComposerContext,
  ComposerReplyContext,
  PendingSend,
  SendRecovery,
} from '#features/composer-ui';

type RecoveryContext = Readonly<{
  access: ComposerAccess;
  current: ComposerContext['current'] | null;
  refresh: () => void;
}>;

function sameSession(
  { original }: PendingSend,
  current: ComposerContext['current'],
  actorId: string,
): boolean {
  const { responsibility } = current;
  return (
    responsibility?.state === 'active' &&
    responsibility.owner_user_id === actorId &&
    responsibility.session_id === original.session_id &&
    current.subject_id === original.subject_id &&
    current.assignment_version === original.expected_assignment_version &&
    current.dialog_generation === original.dialog_generation
  );
}

function changedContext(
  pending: PendingSend,
  { access, current }: RecoveryContext,
  context: ComposerContext | null | undefined,
): boolean {
  if (context === null) return true;
  if (current && !sameSession(pending, current, access.session.principal.userId)) return true;
  const { channel } = context ?? {};
  return (
    !!channel &&
    (channel.accountId !== pending.original.account_id ||
      channel.conversationId !== pending.original.conversation_id)
  );
}

export function useOriginalSendRecovery(
  input: RecoveryContext,
  context: ComposerContext | null | undefined,
  reply: ComposerReplyContext | null,
): Readonly<{ recovery: SendRecovery; canReadOriginal: boolean }> {
  const recovery = useSendRecovery(input.access, input.refresh);
  const { pending, replace } = recovery;
  const retire = !!pending && changedContext(pending, input, context);
  useLayoutEffect(() => {
    if (pending && retire) replace(pending, null);
  }, [pending, retire, replace]);
  return {
    recovery,
    canReadOriginal: !!context && !context.isStale && isOriginalSelection(pending, reply),
  };
}
