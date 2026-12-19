import { useState } from 'react';
import type { MessageBoxChannelConsentResponse } from '@app/contracts';
import { confirmChannel, eligibleChannel } from '../api/consent';
import { replySelection, type ProjectedChannel } from './projection';
import { useScopedAction, type FrameActions } from './use-session';

export function useDialogConsent(props: FrameActions & { channel: ProjectedChannel }): {
  reply: ReturnType<typeof replySelection>;
  required: boolean;
  busy: boolean;
  status: string;
  confirm: () => Promise<void>;
} {
  const { projection, channel } = props;
  const [consent, setConsent] = useState<MessageBoxChannelConsentResponse | null>(null);
  const { busy, status, run } = useScopedAction(props);
  const reply = replySelection(projection, channel, consent);
  const required = !reply && projection.data.requiresAck && eligibleChannel(projection, channel);
  function confirm() {
    return run(async ({ projection, signal }) => {
      const ack = await confirmChannel(projection, channel, signal);
      signal.throwIfAborted();
      setConsent(ack);
      return 'Канал подтверждён.';
    });
  }
  return { reply, required, busy, status, confirm };
}
