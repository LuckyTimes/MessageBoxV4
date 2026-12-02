import { Injectable } from '@nestjs/common';
import {
  LocalCookieAuthenticationFacade,
  LocalMutationSessionFacade,
  type LocalMutationHeaders,
} from '#modules/identity';
import {
  ResolveConversationUseCase,
  type ConversationResolveAuthorization,
} from './conversation-resolve.js';
import type {
  ConversationResolveCommand,
  ConversationResolveRefusal,
  ResolvedConversation,
} from '../domain/conversation-resolve.js';

@Injectable()
export class ResolveConversationMutation {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly sessions: LocalMutationSessionFacade,
    private readonly resolve: ResolveConversationUseCase,
  ) {}

  async execute(
    headers: LocalMutationHeaders,
    command: ConversationResolveCommand,
    signal: AbortSignal,
  ): Promise<ConversationResolveRefusal | ResolvedConversation> {
    const snapshot = Object.freeze({ ...headers });
    const proof = await this.cookies.verifyMutation(snapshot, signal);
    const authorize: ConversationResolveAuthorization = async (work) => {
      // Identity binds mutation proofs to one transaction. Keep the original cookie admission
      // for all stages, and open a separate CSRF check for each transaction that uses it.
      const intent = await this.sessions.prepare(snapshot, signal);
      try {
        return await work((scope) => this.sessions.revalidate(scope, intent));
      } finally {
        this.sessions.finish(intent);
      }
    };
    return this.resolve.execute(proof, command, signal, authorize);
  }
}
