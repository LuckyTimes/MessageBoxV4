import type { CheckedAccessReadPlan } from '#modules/access';
import { DomainError } from '#shared/domain/domain-error';

export interface ListCursorQuery {
  readonly q: string | null;
  readonly queue: string | null;
  readonly groupIds: string | null;
  readonly accountId: string | null;
  readonly mode: 'all' | 'queue' | 'mine' | null;
}

export interface ListCursorContext {
  /** Freshly checked by the owning use case; this context is not an authorization proof. */
  readonly authority: CheckedAccessReadPlan;
  readonly purpose: 'contacts' | 'dialogs';
  readonly scope: Readonly<{ kind: 'local_cookie' }>;
  readonly query: ListCursorQuery;
}

export interface ListCursorRequest<T> {
  readonly context: ListCursorContext;
  readonly orderedItems: readonly T[];
  /** The endpoint explicitly serializes only its whitelisted visible DTO fields. */
  readonly serializeVisibleItem: (item: T) => string;
  readonly cursor: string | undefined;
  /** Authoritative clock returned by the same SQL statement as orderedItems. */
  readonly nowEpochSeconds: number;
}

export interface ListCursorPage<T> {
  readonly items: readonly T[];
  readonly nextCursor: string | null;
}

export class ListCursorExpiredError extends DomainError {
  readonly code = 'CURSOR_EXPIRED';
  readonly kind = 'conflict';
  constructor() {
    super('The list cursor is unavailable.');
  }
}

export class ListCursorUnavailableError extends DomainError {
  readonly code = 'DEPENDENCY_UNAVAILABLE';
  readonly kind = 'unavailable';
  constructor() {
    super('List pagination is unavailable.');
  }
}

/** Pagination only: never admits a principal, authorizes rows or loads a cached snapshot. */
export abstract class ListCursor {
  abstract page<T>(request: ListCursorRequest<T>): ListCursorPage<T>;
}
