import {
  MessageBoxRealtimeHint,
  MessageBoxRealtimeRecoveryResponse,
  MessageBoxRealtimeSubscriptionResponse,
  type MessageBoxRealtimeRefreshRequest,
  type MessageBoxRealtimeSubscribeRequest,
} from '@app/contracts';
import { requestJson, type AccessScope } from '#shared/api';
import { z } from 'zod';

export type CabinetAccess = Readonly<{
  scope: AccessScope;
  csrf: string | undefined;
  tabProof: string;
  subjectId: string | null;
}>;

type Grant = MessageBoxRealtimeSubscriptionResponse;
export type SocketGrant = Grant & Required<Pick<Grant, 'broker'>>;
export type SocketEnd = 'lost' | 'expired' | 'revoked';

type SocketEvents = Readonly<{
  onConnected: () => void;
  onHint: () => void;
  onEnd: (reason: SocketEnd) => void;
}>;

const subscriptions = '/v1/realtime/subscriptions';
const deadlineMs = 10_000;
const forceDisconnect = 3503;
const connectionExpired = 3005;

function controlRequest({ scope, csrf }: CabinetAccess, signal: AbortSignal) {
  return {
    scope,
    signal: AbortSignal.any([signal, AbortSignal.timeout(deadlineMs)]),
    credentials: scope.cabinet?.credentials() ?? { mode: 'local', ...(csrf && { csrf }) },
    method: 'POST',
  } as const;
}

export function requestCabinetGrant(
  access: CabinetAccess,
  signal: AbortSignal,
  proof: string | undefined,
): Promise<Grant> {
  const body: MessageBoxRealtimeSubscribeRequest | MessageBoxRealtimeRefreshRequest =
    proof === undefined
      ? { subject_id: access.subjectId, tab_proof: access.tabProof }
      : { subscription_proof: proof, tab_proof: access.tabProof };
  return requestJson({
    ...controlRequest(access, signal),
    endpoint: proof === undefined ? subscriptions : subscriptions + '/refresh',
    schema: MessageBoxRealtimeSubscriptionResponse,
    body,
  });
}

export function recoverCabinet(
  access: CabinetAccess,
  signal: AbortSignal,
  proof: string,
): Promise<MessageBoxRealtimeRecoveryResponse> {
  return requestJson({
    ...controlRequest(access, signal),
    endpoint: subscriptions + '/recovery',
    schema: MessageBoxRealtimeRecoveryResponse,
    body: { subscription_proof: proof, tab_proof: access.tabProof, cursor: null },
  });
}

const reply = z.object({
  id: z.int().optional(),
  connect: z
    .object({
      client: z.string().min(1),
      subs: z.record(z.string(), z.unknown()).optional(),
      ping: z.int().positive().optional(),
      pong: z.boolean().optional(),
    })
    .optional(),
  push: z
    .object({
      channel: z.string().optional(),
      pub: z.object({ data: MessageBoxRealtimeHint }).optional(),
      disconnect: z.object({ code: z.int() }).optional(),
      unsubscribe: z.object({}).optional(),
    })
    .optional(),
});

function decode(line: string) {
  try {
    const value: unknown = JSON.parse(line);
    return reply.safeParse(value).data;
  } catch {
    return undefined;
  }
}

function endpoint(): URL {
  const url = new URL('/connection/websocket', window.location.origin);
  url.protocol = 'wss:';
  return url;
}

function endReason(code: number, admitted: boolean): SocketEnd {
  if (code === forceDisconnect && admitted) return 'revoked';
  return code === connectionExpired ? 'expired' : 'lost';
}

class CabinetSocket {
  private readonly socket = new WebSocket(endpoint());
  private timer?: number;
  private pingInterval: number | undefined;
  private pong = false;
  private admitted = false;

  private readonly grant: SocketGrant;
  private readonly signal: AbortSignal;
  private readonly events: SocketEvents;

  constructor(grant: SocketGrant, signal: AbortSignal, events: SocketEvents) {
    this.grant = grant;
    this.signal = signal;
    this.events = events;
    this.socket.addEventListener('open', this.connect, { once: true, signal });
    this.socket.addEventListener('message', this.receive, { signal });
    this.socket.addEventListener('close', this.closed, { once: true, signal });
    this.socket.addEventListener('error', this.failed, { once: true, signal });
    signal.addEventListener('abort', this.dispose, { once: true });
    this.armTimer();
  }

  private readonly connect = (): void => {
    this.socket.send(
      JSON.stringify({ id: 1, connect: { data: { ticket: this.grant.broker.ticket } } }),
    );
  };

  private readonly receive = ({ data }: MessageEvent<unknown>): void => {
    if (this.signal.aborted || typeof data !== 'string') return;
    if (Date.now() >= this.grant.broker.expires_at) {
      this.events.onEnd('expired');
      return;
    }

    for (const line of data.trim().split('\n')) this.accept(line);
  };

  private accept(line: string): void {
    if (this.signal.aborted) return;
    this.armTimer();
    if (line === '{}') {
      if (this.pong) this.socket.send('{}');
      return;
    }
    const message = decode(line);
    if (!message) return;
    if (message.id === 1 && !this.admitted) {
      this.admit(message.connect);
    } else if (message.push) {
      this.push(message.push);
    }
  }

  private admit(connection: z.infer<typeof reply>['connect']): void {
    if (!connection?.subs || !Object.hasOwn(connection.subs, this.grant.channel)) {
      this.failed();
      return;
    }
    this.admitted = true;
    this.pingInterval = connection.ping === undefined ? undefined : connection.ping * 1000;
    this.pong = connection.pong === true;
    this.armTimer();
    this.events.onConnected();
  }

  private push({
    channel,
    pub,
    disconnect,
    unsubscribe,
  }: NonNullable<z.infer<typeof reply>['push']>) {
    if (disconnect) {
      this.events.onEnd(endReason(disconnect.code, this.admitted));
    } else if (this.admitted && channel === this.grant.channel) {
      if (unsubscribe) this.events.onEnd('revoked');
      else if (pub?.data.access_revision === this.grant.access_revision) this.events.onHint();
    }
  }

  private readonly closed = ({ code }: CloseEvent): void => {
    this.events.onEnd(endReason(code, this.admitted));
  };

  private readonly failed = (): void => {
    this.events.onEnd('lost');
  };

  private armTimer(): void {
    window.clearTimeout(this.timer);
    const untilExpiry = this.grant.broker.expires_at - Date.now();
    const untilSilent = this.admitted ? (this.pingInterval ?? Infinity) + deadlineMs : deadlineMs;
    this.timer = window.setTimeout(
      () => {
        this.events.onEnd(untilExpiry <= untilSilent ? 'expired' : 'lost');
      },
      Math.max(0, Math.min(untilExpiry, untilSilent, 2_147_483_647)),
    );
  }

  private readonly dispose = (): void => {
    window.clearTimeout(this.timer);
    this.socket.close();
  };
}

export function openCabinetSocket(
  grant: SocketGrant,
  signal: AbortSignal,
  events: SocketEvents,
): void {
  if (!signal.aborted) new CabinetSocket(grant, signal, events);
}
