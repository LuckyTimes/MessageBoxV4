import { Injectable } from '@nestjs/common';
import type {
  MessageBoxCreateMembershipRequest,
  MessageBoxUpdateMembershipRequest,
} from '@app/contracts';
import {
  LocalCookieAuthenticationFacade,
  LocalAuthenticationFacade,
  type LocalMutationHeaders,
} from '#modules/identity';
import type { TrustedTenantBinding } from '#platform/database/transaction-scope';
import { SelfMembershipMutationUseCase } from './self-membership-mutation.use-case.js';
import type { MembershipMutationOutcome } from './self-membership-workflow.js';

export type MembershipHttpCommand =
  | Readonly<{ kind: 'create'; input: MessageBoxCreateMembershipRequest }>
  | Readonly<{ kind: 'update'; userId: string; input: MessageBoxUpdateMembershipRequest }>;
type Route =
  | Readonly<{ kind: 'terminal'; result: MembershipMutationOutcome }>
  | Readonly<{
      kind: 'ordinary';
      proof: object;
      binding: TrustedTenantBinding;
      command: MembershipHttpCommand;
    }>;
function snapshot(command: MembershipHttpCommand): MembershipHttpCommand {
  if (command.kind === 'update')
    return Object.freeze({ ...command, input: Object.freeze({ ...command.input }) });
  const input = command.input;
  const policy =
    input.policy.mode === 'inherit'
      ? { mode: 'inherit' as const }
      : { mode: 'selected' as const, accountIds: [...input.policy.accountIds] };
  return Object.freeze({
    kind: 'create',
    input: {
      ...input,
      groupIds: [...input.groupIds],
      policy,
    },
  });
}
@Injectable()
export class MembershipMutationRouting {
  constructor(
    private readonly cookies: LocalCookieAuthenticationFacade,
    private readonly authentication: LocalAuthenticationFacade,
    private readonly self: SelfMembershipMutationUseCase,
  ) {}
  async execute(
    headers: LocalMutationHeaders,
    input: MembershipHttpCommand,
    correlationId: string,
  ): Promise<Route> {
    const command = snapshot(input);
    const transport = Object.freeze({ ...headers });
    const proof = await this.cookies.verifyMutation(transport);
    const binding = this.authentication.resolve(proof);
    if (command.kind === 'update' && command.userId === binding.actorId) {
      return {
        kind: 'terminal',
        result: await this.self.execute(transport, {
          userId: command.userId,
          input: command.input,
          correlationId,
        }),
      };
    }
    return { kind: 'ordinary', proof, binding, command };
  }
}
