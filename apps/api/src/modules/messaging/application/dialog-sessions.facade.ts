import type { LocalMutationHeaders } from '#modules/identity';
import type { SessionAction } from '../domain/dialog-sessions.js';
import type { SessionState } from './session-state.facade.js';

export interface SessionCommand {
  readonly subjectId: string;
  readonly action: SessionAction;
  readonly idempotencyKey: string;
  readonly expectedVersion: number;
  readonly expectedGeneration: number;
  readonly expectedAssignmentVersion?: number;
  readonly expectedSessionId?: string;
  readonly claimGroupId?: string;
  readonly resumeArchived?: true;
}
export interface SessionCommandResponse {
  readonly outcome: Readonly<{ subjectId: string; version: number }>;
  readonly current: SessionState;
}
export abstract class DialogSessionsFacade {
  abstract execute(
    headers: LocalMutationHeaders,
    input: SessionCommand,
  ): Promise<SessionCommandResponse>;
}
