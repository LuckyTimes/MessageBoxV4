import { createHash, randomBytes, randomUUID } from 'node:crypto';
import type { TransactionScope } from '#platform/database/transaction-scope';
import type { CabinetSsoRepository } from './cabinet-sso.port.js';
import type { DialogAssertionVerifier, DialogRepository } from './dialog-embed-api.port.js';
import type { IntegrationTrust } from './integration-admin.port.js';
import {
  assertDialogLive,
  assertDialogSdkBindingLive,
  DialogDenied,
  DialogScopeConflict,
  DialogUnavailable,
  type DialogAssertionReplay,
  type DialogSdkCorrelation,
  type DialogSdkGrant,
  type DialogState,
} from '../domain/dialog-embed-api.js';

export type LaunchInput = Readonly<{
  credential: string;
  assertion: string;
  origin: string;
  subjectId: string;
}>;
export type LaunchEntry = Readonly<{
  kind: 'launch';
  state: DialogState;
  raw: string;
  replay?: DialogAssertionReplay;
}>;
export type ConfirmEntry = Readonly<{
  kind: 'confirm';
  state: DialogState;
  replay: DialogAssertionReplay;
  correlation: DialogSdkCorrelation;
  assertionExpiresAt: number;
}>;
export type ConfirmInput = Readonly<{ credential: string; assertion: string; code: string }>;

const hash = (raw: string): string => createHash('sha256').update(raw).digest('hex');
function assertionReplay(
  claim: Readonly<{ iss: string; jti: string; exp: number; integrationId: string }>,
): DialogAssertionReplay {
  return {
    integrationId: claim.integrationId,
    jtiHash: hash(JSON.stringify([claim.iss, claim.jti])),
    retainUntil: new Date(claim.exp * 1_000 + 30_000).toISOString(),
  };
}
function sdkSessionHash(id: string): string {
  return hash(JSON.stringify(['messagebox/dialog-sdk/external-session/v1', id]));
}
function sameCorrelation(a: DialogSdkCorrelation, b: DialogSdkCorrelation): boolean {
  return (
    a.instanceId === b.instanceId &&
    a.generation === b.generation &&
    a.requestNonce === b.requestNonce
  );
}

function verifyLaunch(
  input: LaunchInput,
  trust: IntegrationTrust,
  profile: 'legacy' | 'sdk-launch',
  verifier: DialogAssertionVerifier,
): Readonly<{ exp: number; replay?: DialogAssertionReplay; grant?: DialogSdkGrant }> {
  if (!trust.config.origins.includes(input.origin)) throw new DialogDenied();
  if (profile === 'legacy') return verifier.verify(input.assertion, trust);
  const claim = verifier.verifySdkLaunch(input.assertion, trust);
  if (claim.parentOrigin !== input.origin || claim.subjectId !== input.subjectId)
    throw new DialogDenied();
  return {
    exp: claim.exp,
    replay: assertionReplay(claim),
    grant: { externalSessionHash: sdkSessionHash(claim.externalSessionId) },
  };
}

export function dialogSecret(prefix: string, state: DialogState): string {
  return (
    prefix + '.' + state.tenantId + '.' + state.id + '.' + randomBytes(32).toString('base64url')
  );
}

export async function prepareLaunch(
  input: LaunchInput,
  profile: 'legacy' | 'sdk-launch',
  runtime: Readonly<{ verifier: DialogAssertionVerifier; candidates: CabinetSsoRepository }>,
): Promise<LaunchEntry> {
  const subject = runtime.verifier.subject(input.assertion, profile);
  const { candidate, trust } = await runtime.candidates.candidate(input.credential, subject);
  const { exp, replay, grant } = verifyLaunch(input, trust, profile, runtime.verifier);
  const state: DialogState = {
    id: randomUUID(),
    tenantId: candidate.tenantId,
    integrationId: trust.integrationId,
    userId: trust.userId,
    mappingId: trust.mappingId,
    integrationRevision: trust.revision,
    mappingRevision: trust.mappingRevision,
    subject,
    parentOrigin: input.origin,
    subjectId: input.subjectId,
    scopeRevision: 1,
    codeHash: '',
    tokenHash: null,
    expiresAt: new Date(Math.min(Date.now() + 60000, exp * 1000)).toISOString(),
    assertionExpiresAt: new Date(exp * 1000).toISOString(),
    consumed: false,
    revoked: false,
    ...(grant === undefined ? {} : { sdkGrant: grant }),
    local: {
      membershipId: '',
      membershipRevision: '',
      credentialRevision: '',
      authRevision: '',
      lifecycleRevision: 0,
      role: 'manager',
    },
  };
  const raw = dialogSecret('mbdc1', state);
  return {
    kind: 'launch',
    state: { ...state, codeHash: hash(raw) },
    raw,
    ...(replay === undefined ? {} : { replay }),
  };
}

function requireConfirmationAuthority(
  state: DialogState,
  tenantId: string,
  trust: IntegrationTrust,
  subject: string,
): void {
  if (
    state.tenantId !== tenantId ||
    state.integrationId !== trust.integrationId ||
    state.integrationRevision !== trust.revision ||
    state.userId !== trust.userId ||
    state.mappingId !== trust.mappingId ||
    state.mappingRevision !== trust.mappingRevision ||
    state.subject !== subject
  )
    throw new DialogDenied();
}

export async function prepareConfirmation(
  input: ConfirmInput,
  runtime: Readonly<{ verifier: DialogAssertionVerifier; candidates: CabinetSsoRepository }>,
  repository: DialogRepository,
): Promise<ConfirmEntry> {
  const subject = runtime.verifier.subject(input.assertion, 'sdk-confirm');
  const { candidate, trust } = await runtime.candidates.candidate(input.credential, subject);
  const claim = runtime.verifier.verifySdkConfirm(input.assertion, trust);
  const state = await repository.lookup(input.code, 'code', {
    tenantId: candidate.tenantId,
    integrationId: trust.integrationId,
    reference: claim.reference,
  });
  requireConfirmationAuthority(state, candidate.tenantId, trust, subject);
  if (
    state.id !== claim.reference ||
    state.parentOrigin !== claim.parentOrigin ||
    state.sdkGrant?.externalSessionHash !== sdkSessionHash(claim.externalSessionId)
  )
    throw new DialogDenied();
  return {
    kind: 'confirm',
    state,
    assertionExpiresAt: claim.exp * 1_000,
    correlation: claim.correlation,
    replay: { ...assertionReplay(claim), confirmationHash: hash(input.assertion) },
  };
}

export function checkConfirmation(entry: ConfirmEntry, state: DialogState): void {
  assertDialogLive('code', state);
  if (
    state.codeHash !== entry.state.codeHash ||
    state.integrationRevision !== entry.state.integrationRevision ||
    state.sdkGrant?.externalSessionHash !== entry.state.sdkGrant?.externalSessionHash
  )
    throw new DialogDenied();
  if (entry.assertionExpiresAt <= Date.now()) throw new DialogUnavailable();
  if (state.sdkGrant?.binding) assertDialogSdkBindingLive(state.sdkGrant);
}

export async function persistConfirmation(
  scope: TransactionScope,
  repository: DialogRepository,
  entry: ConfirmEntry,
  state: DialogState,
): Promise<void> {
  const grant = state.sdkGrant;
  if (!grant) throw new DialogDenied();
  if (grant.binding && !sameCorrelation(grant.binding.correlation, entry.correlation))
    throw new DialogScopeConflict();

  const reserved = await repository.reserveAssertion(scope, entry.replay);
  if (reserved === 'used') throw new DialogUnavailable();
  if (grant.binding) {
    if (reserved !== 'retry') throw new DialogScopeConflict();
    return;
  }
  if (reserved !== 'fresh') throw new DialogUnavailable();

  const next = {
    ...state,
    sdkGrant: {
      ...grant,
      binding: {
        correlation: entry.correlation,
        expiresAt: new Date(
          Math.min(Date.parse(state.expiresAt), entry.assertionExpiresAt),
        ).toISOString(),
      },
    },
  };
  if (await repository.hasSdkReplay(scope, next)) throw new DialogUnavailable();
  await repository.save(scope, next);
}
