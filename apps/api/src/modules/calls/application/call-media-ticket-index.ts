import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type {
  MessageBoxCallMediaTicketRequest,
  MessageBoxCallMediaTicketResponse,
} from '@app/contracts';
import type { CallMediaAccess } from './call-media-ports.js';
import { CallUnavailableError } from '../domain/call-control.js';

type Entry = Readonly<{
  request: MessageBoxCallMediaTicketRequest;
  expiresAt: number;
  dialog?: CallMediaAccess;
}>;

@Injectable()
export class CallMediaTicketIndex {
  private readonly tickets = new Map<string, Entry>();
  private pending = 0;

  async issue(
    request: MessageBoxCallMediaTicketRequest,
    issue: () => Promise<MessageBoxCallMediaTicketResponse>,
    dialog?: CallMediaAccess,
  ): Promise<MessageBoxCallMediaTicketResponse> {
    const now = Date.now();
    for (const [digest, entry] of this.tickets) {
      if (entry.expiresAt <= now) this.tickets.delete(digest);
    }
    if (this.tickets.size + this.pending >= 1024) throw new CallUnavailableError();
    this.pending += 1;
    try {
      const issued = await issue();
      this.tickets.set(digestTicket(issued.ticket), {
        request: Object.freeze({ ...request }),
        expiresAt: Date.parse(issued.expires_at),
        ...(dialog && { dialog }),
      });
      return issued;
    } finally {
      this.pending -= 1;
    }
  }

  find(callId: string, ticket: string): Entry | undefined {
    const entry = this.tickets.get(digestTicket(ticket));
    return entry?.request.call_id === callId && entry.expiresAt > Date.now() ? entry : undefined;
  }

  forget(digest: string): void {
    this.tickets.delete(digest);
  }
}

function digestTicket(ticket: string): string {
  return createHash('sha256').update(ticket).digest('hex');
}
