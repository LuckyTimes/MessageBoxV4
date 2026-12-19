import { workspaceRead } from './cabinet-credentials.js';
import { Injectable } from '@nestjs/common';
import { AccessFacade, AccessReadFacade } from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import { ContactListRepository, type ContactListItem } from './contact-list.repository.js';
import { encodeContactJson } from '../domain/contact-json.encoder.js';
import { ListCursor } from './list-cursor.js';

export interface ContactListQuery {
  readonly q: string;
  readonly queue: string;
  readonly groupIds: string;
  readonly cursor?: string;
}
export interface ContactListResult {
  readonly items: readonly ContactListItem[];
  readonly next_cursor: string | null;
}
function visibleContact(item: ContactListItem): string {
  return encodeContactJson([
    item.id,
    item.display_name,
    item.phones,
    item.identities.map((identity) => [
      identity.messenger,
      identity.external_peer_id,
      identity.username,
      identity.phone,
    ]),
  ]);
}
@Injectable()
export class ListContactsOperation {
  constructor(
    private readonly access: AccessFacade,
    private readonly reads: AccessReadFacade,
    private readonly contacts: ContactListRepository,
    private readonly cursors: ListCursor,
  ) {}

  async execute(
    scope: TransactionScope,
    proof: unknown,
    query: ContactListQuery,
  ): Promise<ContactListResult> {
    const read = workspaceRead(proof);
    const context = await this.access.resolveCurrentContext(scope, {
      kind: read.kind,
      proof: read.proof,
    });
    const plan = await this.reads.create(scope, context);
    const snapshot = await this.contacts.snapshot(scope, plan, query.q);
    const authority = await this.reads.revalidate(scope, plan);
    const session = read.kind === 'full_iframe' ? await read.current(scope) : null;
    const page = this.cursors.page({
      context: {
        authority,
        purpose: 'contacts',
        // The list cursor has one legacy workspace tag. Its query digest also binds T2.
        scope: { kind: 'local_cookie' },
        query: {
          q: query.q,
          queue: query.queue,
          groupIds: query.groupIds,
          accountId: session
            ? JSON.stringify([read.kind, session.id, session.lineageGeneration])
            : null,
          mode: null,
        },
      },
      orderedItems: snapshot.items,
      serializeVisibleItem: visibleContact,
      cursor: query.cursor === '' ? undefined : query.cursor,
      nowEpochSeconds: snapshot.nowEpochSeconds,
    });
    return Object.freeze({ items: page.items, next_cursor: page.nextCursor });
  }
}
