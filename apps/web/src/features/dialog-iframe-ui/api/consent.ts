import { MessageBoxChannelConsentRequest, MessageBoxChannelConsentResponse } from '@app/contracts';
import { HttpFailure, requestJson } from '#shared/api';
import { resourceRequest, type DialogChannel } from './requests';
import type { DialogProjection } from '../model/projection';

export function eligibleChannel({ data }: DialogProjection, channel: DialogChannel): boolean {
  return (
    data.current.responsibility?.state === 'active' &&
    data.candidates.some(
      (c) => c.conversationId === channel.conversationId && c.accountId === channel.accountId,
    )
  );
}

export async function confirmChannel(
  projection: DialogProjection,
  channel: DialogChannel,
  signal: AbortSignal,
): Promise<MessageBoxChannelConsentResponse> {
  const { data, scope } = projection;
  const { current } = data;
  if (
    !data.requiresAck ||
    current.responsibility?.state !== 'active' ||
    !eligibleChannel(projection, channel)
  )
    throw new HttpFailure('closed');
  const ack = await requestJson({
    ...resourceRequest(projection, signal),
    method: 'POST',
    endpoint: '/v1/subjects/' + scope.subjectId + '/channel-consents',
    body: MessageBoxChannelConsentRequest.parse({
      idempotency_key: crypto.randomUUID(),
      expected_assignment_version: current.assignment_version,
      dialog_generation: current.dialog_generation,
      session_id: current.responsibility.session_id,
      conversation_id: channel.conversationId,
      account_id: channel.accountId,
    }),
    schema: MessageBoxChannelConsentResponse,
  });
  if (ack.assignment_version !== current.assignment_version || ack.account_id !== channel.accountId)
    throw new HttpFailure('protocol');
  return ack;
}
