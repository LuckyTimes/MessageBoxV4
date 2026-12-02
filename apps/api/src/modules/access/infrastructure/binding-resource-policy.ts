import type { CheckedAccessReadPlan } from '../application/access-read-plan.js';
import {
  SessionResourceUnavailableError,
  type SessionResourceFacts,
} from '../application/session-resource-authority.js';
import { AccessDeniedError } from '../application/access-policy.js';
import { canAccess } from './session-resource-policy.js';

/** Both existing resources came from the sole same-scope owning issuer. */
export function requireBinding(
  plan: CheckedAccessReadPlan,
  source: SessionResourceFacts,
  target: SessionResourceFacts | null,
): void {
  if (!canAccess(plan, source)) throw new SessionResourceUnavailableError();
  if (target !== null && (target.kind !== 'contact' || !canAccess(plan, target)))
    throw new SessionResourceUnavailableError();
  const targetGroupId = target === null ? source.currentGroupId : target.currentGroupId;
  if (!plan.isTenantAdmin && (source.kind === 'contact' || source.currentGroupId !== targetGroupId))
    throw new AccessDeniedError();
}
