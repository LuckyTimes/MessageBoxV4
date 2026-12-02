import { serviceRequest } from './native-account-service-cases.js';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  AccessFacade,
  AccessReadFacade,
  HistoryReadAuthorityFacade,
  ContactGroupGrantFacade,
  SessionResourceAuthorityFacade,
  SendEligibilityFacade,
  OriginalSessionSendFacade,
  TenantInfrastructureFacade,
} from '#modules/access';
import type { TransactionScope } from '#platform/database/transaction-scope';
import {
  freshPolicyContext,
  policyRequest,
  type PolicyContext,
} from './native-inbound-policy-cases.js';
const principalChanges = {
  kind: 'member',
  purpose: 'provider_receipt',
  principalId: 'another-lineage',
  sourceId: 'foreign-source',
  runtimeEpoch: 'restarted',
  expiresAt: '2000-01-01T00:00:00Z',
  workspaceRevision: 999,
};
const originChanges = {
  tenantId: randomUUID(),
  accountId: randomUUID(),
  provider: 'max',
  connectorId: 'another',
  companyId: 'another',
  nativeAccountId: 'another',
  profile: 'another',
  nativeIdentityFingerprint: 'another',
  accountGeneration: 99,
  configVersion: 99,
  resourceRevision: 99,
  effectiveCutoff: '2090-01-01T00:00:00Z',
};
export async function targetCases(c: PolicyContext): Promise<void> {
  const original = policyRequest(c);
  await c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
    const permission = await c.policy.authorize(scope, c.proof, original);
    for (const [field, value] of Object.entries(principalChanges)) {
      const request = structuredClone(original);
      Reflect.set(request.target, field, value);
      await assert.rejects(c.policy.authorize(scope, c.proof, request));
      await assert.rejects(c.policy.revalidate(scope, permission, request));
      c.results.push('exact target principal field rejects: ' + field);
    }
    for (const [field, value] of Object.entries(originChanges)) {
      const request = structuredClone(original);
      Reflect.set(request.target.origin, field, value);
      await assert.rejects(c.policy.authorize(scope, c.proof, request));
      await assert.rejects(c.policy.revalidate(scope, permission, request));
      c.results.push('exact target origin field rejects: ' + field);
    }
    await operationCases(c, scope);
    const mutable = structuredClone(original);
    const pending = c.policy.authorize(scope, c.proof, mutable);
    Reflect.set(mutable.target.origin, 'accountId', randomUUID());
    const captured = await pending;
    await c.policy.revalidate(scope, captured, original);
    await assert.rejects(c.policy.revalidate(scope, captured, mutable));
    c.results.push('target captured before awaits; caller mutation cannot redirect authority');
  });
}
async function operationCases(c: PolicyContext, scope: TransactionScope): Promise<void> {
  const original = policyRequest(c);
  for (const operation of [
    'cabinet',
    'admin',
    'read',
    'history',
    'contact',
    'session',
    'integration',
    'outgoing',
    'send',
    'voice',
    'call',
    'media_upload',
    'media_attach',
    'media_stage',
    'other_account',
  ]) {
    const request = structuredClone(original);
    Reflect.set(request, 'operation', operation);
    await assert.rejects(c.policy.authorize(scope, c.proof, request), { code: 'ACCESS_DENIED' });
    c.results.push('service operation allowlist denies ' + operation);
  }
}
export async function memberBoundaries(c: PolicyContext): Promise<void> {
  const app = c.h.gateway.app;
  await c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
    const request = policyRequest(c);
    const permission = await c.policy.authorize(scope, c.proof, request);
    const access = app.get(AccessFacade);
    for (const kind of [
      'local_cookie',
      'full_iframe',
      'dialog_iframe',
      'platform',
      'original_session_background',
    ] as const) {
      await assert.rejects(access.resolveCurrentContext(scope, { kind, proof: c.proof }));
    }
    await assert.rejects(access.currentProjection(scope, permission));
    await assert.rejects(
      access.authorizeAdministration(scope, permission, {
        operation: 'group_list',
        targetUserIds: [],
      }),
    );
    await assert.rejects(app.get(AccessReadFacade).create(scope, permission));
    await assert.rejects(
      app.get(HistoryReadAuthorityFacade).authorize(scope, permission, permission),
    );
    await assert.rejects(app.get(ContactGroupGrantFacade).revalidate(scope, permission));
    await mutationBoundaries(c, scope, permission);
  });
  c.results.push(
    'real public cabinet/admin/read/history/contact/session/replay/send/original-session/interactive media/030 namespace APIs deny service permission',
  );
}
async function mutationBoundaries(
  c: PolicyContext,
  scope: TransactionScope,
  permission: unknown,
): Promise<void> {
  const app = c.h.gateway.app;
  await assert.rejects(
    app
      .get(SessionResourceAuthorityFacade)
      .authorize(scope, permission, permission, { action: 'start' }),
  );
  await assert.rejects(
    app
      .get(SessionResourceAuthorityFacade)
      .authorizeReplay(scope, permission, permission, { expectedGeneration: 0 }),
  );
  await assert.rejects(
    app.get(SessionResourceAuthorityFacade).authorize(scope, permission, permission, {
      action: 'media_upload',
      expectedSessionId: randomUUID(),
      expectedGeneration: 0,
      expectedAssignmentVersion: 0,
    }),
  );
  await assert.rejects(
    app
      .get(SendEligibilityFacade)
      .candidates(scope, permission, { accountIds: [c.scenario.record.accountId] }),
  );
  await assert.rejects(
    app.get(OriginalSessionSendFacade).authorize(scope, permission, permission, {
      accountId: c.scenario.record.accountId,
      expectedSessionId: randomUUID(),
      expectedGeneration: 0,
      expectedAssignmentVersion: 0,
    }),
  );
  await assert.rejects(
    app
      .get(TenantInfrastructureFacade)
      .resolve(scope, permission, c.proof, { kind: 'storage', localId: 'service', use: 'write' }),
  );
}

export async function foreignProofCases(c: PolicyContext): Promise<void> {
  const foreign = await freshPolicyContext(c);
  const otherRef = c.h.other.reference(c.bridge.resolve(c.proof).origin);
  const otherProof = await c.h.other.privateIssuer().renew(otherRef);
  await c.h.gateway.runner.run(serviceRequest(c), async (scope) => {
    for (const proof of [foreign.proof, otherProof]) {
      await assert.rejects(
        c.policy.authorize(scope, proof, { operation: 'ingest', target: c.bridge.resolve(proof) }),
      );
    }
  });
  c.results.push(
    'genuine foreign tenant/account/source proofs fail same-scope technical actor lineage',
  );
}
