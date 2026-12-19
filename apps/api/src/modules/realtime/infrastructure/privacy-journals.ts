import { Injectable } from '@nestjs/common';
import { AccessPrivacyIntents } from '#modules/access';
import { IdentityChangeIntentsFacade, type IdentityChangeIntent } from '#modules/identity';
import { IntegrationChangesFacade, type IntegrationChangeIntent } from '#modules/integrations';
import { WorkspacePrivacyIntents } from '#modules/workspaces';
import type { TransactionScope } from '#platform/database/transaction-scope';

export const privacyProducers = ['identity', 'access', 'workspaces', 'integrations'] as const;
export type PrivacyProducer = (typeof privacyProducers)[number];
export type PrivacyEvent =
  | Readonly<{ producer: 'identity'; event: IdentityChangeIntent }>
  | Readonly<{ producer: 'access' | 'workspaces'; event: { id: string; revision: number } }>
  | Readonly<{ producer: 'integrations'; event: IntegrationChangeIntent }>;

@Injectable()
export class PrivacyJournals {
  constructor(
    private readonly identity: IdentityChangeIntentsFacade,
    private readonly access: AccessPrivacyIntents,
    private readonly workspaces: WorkspacePrivacyIntents,
    private readonly integrations: IntegrationChangesFacade,
  ) {}
  async first(scope: TransactionScope, producer: PrivacyProducer): Promise<PrivacyEvent | null> {
    switch (producer) {
      case 'identity': {
        const [event] = await this.identity.pending(scope, { consumer: 'realtime', limit: 1 });
        return event ? { producer, event } : null;
      }
      case 'integrations': {
        const [event] = await this.integrations.pending(scope, 1);
        return event ? { producer, event } : null;
      }
      case 'access':
      case 'workspaces': {
        const event = await this[producer].pending(scope);
        return event ? { producer, event } : null;
      }
    }
  }
  acknowledge(scope: TransactionScope, { producer, event }: PrivacyEvent): Promise<void> {
    return producer === 'identity'
      ? this.identity.acknowledge(scope, { eventId: event.id, consumer: 'realtime' })
      : this[producer].acknowledge(scope, event.id);
  }
}
