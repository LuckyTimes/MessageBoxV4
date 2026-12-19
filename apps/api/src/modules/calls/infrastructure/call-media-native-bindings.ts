import type { WebSocket } from 'ws';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { CallRecord } from '../domain/call-control.js';
import type {
  NativeCallMediaReservation,
  PrivateMediaOffer,
} from './private-call-media-handshake.js';

export type CallMediaNativeReservation = Omit<
  NativeCallMediaReservation,
  'origin' | 'browserTicketDigest'
> &
  Readonly<{ transport?: Pick<CallMediaNativeBindings, 'connect' | 'renew'> }>;
export type CallMediaNativeOpen = Pick<PrivateMediaOffer, 'path' | 'headers'>;
export type CallMediaNativeRenew = Pick<PrivateMediaOffer['lease'], 'path' | 'owner'>;

/**
 * Owning connector binding. Admission and reservation read current directional proof
 * under the Calls fences. Connect uses the selected private route without redirects or
 * compression and caps the inbound WebSocket payload at 1920 bytes.
 */
export abstract class CallMediaNativeBindings {
  abstract admitted(
    scope: TransactionScope,
    call: CallRecord,
    signal: AbortSignal,
  ): Promise<boolean>;
  abstract reservation(
    scope: TransactionScope,
    call: CallRecord,
    signal: AbortSignal,
  ): Promise<CallMediaNativeReservation | null>;
  abstract connect(request: CallMediaNativeOpen, signal: AbortSignal): Promise<WebSocket>;
  abstract renew(request: CallMediaNativeRenew, signal: AbortSignal): Promise<unknown>;
}
