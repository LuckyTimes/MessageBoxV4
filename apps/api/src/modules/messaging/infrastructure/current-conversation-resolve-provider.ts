import { Injectable } from '@nestjs/common';
import { ProviderDirectResolve, type ProviderDirectResolveRoute } from '#modules/connections';
import {
  ConversationResolveProvider,
  type ConversationResolveAddress,
  type ConversationResolveCapabilities,
  type ConversationResolveLookup,
  type ObserveResolveCapabilities,
} from '../domain/conversation-resolve.js';

@Injectable()
export class CurrentConversationResolveProvider extends ConversationResolveProvider {
  constructor(private readonly runtime: ProviderDirectResolve) {
    super();
  }

  capabilities(
    _account: ProviderDirectResolveRoute['account'],
    kind: ConversationResolveAddress['kind'],
    route: ProviderDirectResolveRoute,
  ): ConversationResolveCapabilities | null {
    return this.runtime.current(route, kind);
  }

  override nativeAdmission(
    route: ProviderDirectResolveRoute,
    kind: ConversationResolveAddress['kind'],
  ): ObserveResolveCapabilities | undefined {
    return this.runtime.usesNative(route)
      ? (signal: AbortSignal) => this.runtime.observeNative(route, kind, signal)
      : undefined;
  }

  lookup(input: ConversationResolveLookup): Promise<unknown> {
    return this.runtime.lookup(input.route, input.address, input.runtimeEpoch, input.signal);
  }
}
