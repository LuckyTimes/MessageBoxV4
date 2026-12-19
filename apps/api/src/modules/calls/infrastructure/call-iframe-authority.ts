import { isDeepStrictEqual } from 'node:util';
import type { AccessReadFacade, CheckedAccessReadPlan } from '#modules/access';
import type { ChannelConsentFacade } from '#modules/messaging';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  currentSelection,
  isViewQuery,
  type CallAuthorityRequest,
  type CurrentCallAuthority,
} from '../application/call-control-ports.js';
import { CallDeniedError } from '../domain/call-control.js';

type Dependencies = Readonly<{
  channels: ChannelConsentFacade;
  reads: AccessReadFacade;
  plan: object;
  context: object;
  reader: CurrentCallAuthority['reader'];
  nativeDisconnected: boolean;
}>;
type Channel = Readonly<{
  current: CheckedAccessReadPlan;
  callPeer: CurrentCallAuthority['callPeer'];
  confirmBound: CurrentCallAuthority['confirmBound'];
}>;
function boundIframe(request: CallAuthorityRequest): boolean {
  return (
    request.purpose !== 'query' &&
    request.command.action !== 'prepare' &&
    (request.authKind === 'dialog_iframe' || request.authKind === 'full_iframe')
  );
}

export async function resolveCallChannel(
  scope: TransactionScope,
  request: CallAuthorityRequest,
  deps: Dependencies,
): Promise<Channel> {
  const { channels, reads, plan, context, reader, nativeDisconnected } = deps;
  const selection = currentSelection(request.command);
  if (!nativeDisconnected && !isViewQuery(request)) {
    if (boundIframe(request)) return checkBoundIframe(scope, selection, deps);
    await channels.requireCurrent(scope, context, selection);
  }
  const current = await reads.revalidate(scope, plan);
  const callPeer: CurrentCallAuthority['callPeer'] = reader
    ? undefined
    : (observed) =>
        channels.requireCurrentCallPeer(
          scope,
          context,
          observed === undefined
            ? { ...selection, direction: 'outgoing' }
            : { ...selection, direction: 'incoming', observed },
        );
  return { current, callPeer, confirmBound: undefined };
}

async function checkBoundIframe(
  scope: TransactionScope,
  selection: ReturnType<typeof currentSelection>,
  { channels, reads, plan, context }: Dependencies,
): Promise<Channel> {
  // Resolve the direct target before comparing a stored native observation.
  // This lookup itself checks the current channel, responsibility and consent.
  const selected = await channels.requireCurrentCallPeer(scope, context, {
    ...selection,
    direction: 'outgoing',
  });
  const current = await reads.revalidate(scope, plan);
  const callPeer: NonNullable<CurrentCallAuthority['callPeer']> = (observed) => {
    if (
      observed &&
      (observed.tenantId !== scope.tenantId ||
        observed.accountId !== selection.accountId ||
        observed.externalId !== selected.externalId)
    )
      throw new CallDeniedError();
    return Promise.resolve(selected);
  };
  // Account and subject stay exclusively locked throughout this selection.
  // Recheck the actor under the original plan before committing a bound command.
  const confirmBound = async () => {
    if (!isDeepStrictEqual(current, await reads.revalidate(scope, plan)))
      throw new CallDeniedError();
  };
  return { current, callPeer, confirmBound };
}
