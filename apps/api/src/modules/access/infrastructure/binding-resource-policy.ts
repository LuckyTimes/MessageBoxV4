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
  const failure = bindingFailure(plan, source, target);
  if (failure === 'unavailable') throw new SessionResourceUnavailableError();
  if (failure === 'denied') throw new AccessDeniedError();
}

export function permitsExistingBinding(
  plan: CheckedAccessReadPlan,
  source: SessionResourceFacts,
  target: SessionResourceFacts,
): boolean {
  return bindingFailure(plan, source, target) === null;
}

function bindingFailure(
  plan: CheckedAccessReadPlan,
  source: SessionResourceFacts,
  target: SessionResourceFacts | null,
): 'unavailable' | 'denied' | null {
  if (!canAccess(plan, source)) return 'unavailable';
  if (target !== null && (target.kind !== 'contact' || !canAccess(plan, target)))
    return 'unavailable';
  const targetGroupId = target === null ? source.currentGroupId : target.currentGroupId;
  if (!plan.isTenantAdmin && (source.kind === 'contact' || source.currentGroupId !== targetGroupId))
    return 'denied';
  return null;
}
