import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import {
  DeliveryObservationFacade,
  DeliveryAttemptRegistration,
  type DeliveryAttemptSnapshot,
  type VerifiedDeliveryEvent,
} from '#modules/connections';
import type { GatewayFixture, GatewayScenario } from './provider-outbound-gateway.fixture.js';
import { preparationLocks } from '../../src/modules/connections/infrastructure/delivery-observation-planning.js';

export const deliveryCaseNames = [
  'D01 registered lookup uses a fresh current account origin and is consumed once',
  'D02 unsupported lookup never mints delivery evidence',
  'D03 mismatched attempt snapshot is rejected by the existing strict authority',
  'D04 raw event objects are not opaque references',
  'D05 a genuine provider receipt remains historical after account generation changes',
  'D06 provider mutation between capture and lookup never reaches the wrong backend',
  'D07 fresh lookup consumption rejects account generation changed after observation',
] as const;
function preparation(
  fixture: GatewayFixture,
  authorizations: WeakMap<object, DeliveryAttemptSnapshot>,
): (target: GatewayScenario) => Promise<object> {
  const facade = fixture.app.get(DeliveryObservationFacade);
  fixture.app.get(DeliveryAttemptRegistration).register({
    load: (_scope, authorization) => {
      if (typeof authorization !== 'object' || authorization === null)
        throw new Error('No controlled owner');
      const snapshot = authorizations.get(authorization);
      if (!snapshot) throw new Error('No controlled row');
      return Promise.resolve(snapshot);
    },
  });
  return async (target: GatewayScenario): Promise<object> => {
    const snapshot: DeliveryAttemptSnapshot = {
      ...target.record,
      operationId: randomUUID(),
      purpose: 'reconcile',
      commandKey: null,
    };
    // Strict schema admits only the actual delivery snapshot fields, never the dispatch record extras.
    const exact: DeliveryAttemptSnapshot = {
      operationId: snapshot.operationId,
      purpose: snapshot.purpose,
      commandKey: null,
      tenantId: snapshot.tenantId,
      actorId: snapshot.actorId,
      subjectId: snapshot.subjectId,
      accountId: snapshot.accountId,
      conversationId: snapshot.conversationId,
      messageId: snapshot.messageId,
      attemptId: snapshot.attemptId,
      providerKey: snapshot.providerKey,
      nativeIdentityFingerprint: snapshot.nativeIdentityFingerprint,
      accountGeneration: snapshot.accountGeneration,
      attemptRevision: snapshot.attemptRevision,
    };
    const authorization = Object.freeze({});
    authorizations.set(authorization, exact);
    const request = await fixture.request(target);
    return facade.prepare(
      {
        ...request,
        operationId: 'delivery:prepare:' + exact.operationId,
        locks: preparationLocks(exact),
      },
      authorization,
    );
  };
}
async function lookupCases(
  fixture: GatewayFixture,
  scenario: GatewayScenario,
  prepared: (target: GatewayScenario) => Promise<object>,
  authorizations: WeakMap<object, DeliveryAttemptSnapshot>,
): Promise<void> {
  const facade = fixture.app.get(DeliveryObservationFacade);
  const signal = new AbortController().signal;
  fixture.state.lookupEnabled = true;
  const handle = await prepared(scenario);
  const observation = await facade.observe(handle, signal);
  assert.equal(facade.planObservation(observation).externalId, 'controlled-native-id');
  const plan = facade.planObservation(observation);
  const authorization = Object.freeze({});
  authorizations.set(authorization, plan.snapshot);
  const request = {
    ...(await fixture.request(scenario)),
    operationId: plan.operationId,
    locks: plan.locks,
  };
  const consume = () =>
    fixture.runner.run(request, (scope) => facade.consume(scope, authorization, observation));
  assert.equal((await consume()).externalId, 'controlled-native-id');
  await assert.rejects(consume());

  await assert.rejects(facade.observe(handle, signal));
  fixture.state.lookupEnabled = false;
  await assert.rejects(facade.observe(await prepared(scenario), signal));
  fixture.state.lookupEnabled = true;
  fixture.state.lookupMismatch = true;
  await assert.rejects(facade.observe(await prepared(scenario), signal));
  fixture.state.lookupMismatch = false;
  await assert.rejects(facade.authenticateEvent({ eventId: 'untrusted' }, signal));
}
function eventFor(scenario: GatewayScenario): VerifiedDeliveryEvent {
  return {
    tenantId: scenario.record.tenantId,
    accountId: scenario.record.accountId,
    nativeIdentityFingerprint: scenario.record.nativeIdentityFingerprint,
    accountGeneration: scenario.record.accountGeneration,
    conversationId: scenario.record.conversationId,
    providerKey: scenario.record.providerKey,
    externalId: 'controlled-native-id',
    issuerId: 'controlled-provider',
    eventId: 'opaque-native-id',
    evidenceKind: 'provider_receipt',
    messageId: null,
    attemptId: null,
    attemptRevision: null,
    outcome: 'accepted',
    failureReason: null,
    failureRetryable: false,
    deliverySupported: null,
    deliveryNote: null,
  };
}
async function historicalCase(fixture: GatewayFixture, scenario: GatewayScenario): Promise<void> {
  const facade = fixture.app.get(DeliveryObservationFacade);
  const signal = new AbortController().signal;
  const reference = Object.freeze({});
  const event = eventFor(scenario);
  fixture.state.events.set(reference, event);
  const receipt = await facade.authenticateEvent(reference, signal);
  const plan = facade.planEvent(receipt);
  await fixture.auth.database.admin.query(
    'UPDATE connections.accounts SET account_generation=account_generation+1 WHERE tenant_id=$1 AND id=$2',
    [event.tenantId, event.accountId],
  );
  const request = await fixture.request(scenario);
  const checked = await fixture.runner.run(
    { ...request, operationId: plan.operationId, locks: plan.locks },
    (scope) => facade.consumeEvent(scope, receipt),
  );
  assert.equal(checked.projection, 'historical_pending');
  assert.equal(checked.event.nativeIdentityFingerprint, event.nativeIdentityFingerprint);
}
async function mutatedProviderCase(
  fixture: GatewayFixture,
  prepared: (target: GatewayScenario) => Promise<object>,
): Promise<void> {
  const facade = fixture.app.get(DeliveryObservationFacade);
  const signal = new AbortController().signal;
  const fresh = await fixture.seed();
  const pending = await prepared(fresh);
  const before = fixture.state.lookups;
  fixture.state.provider = 'max';
  try {
    await assert.rejects(facade.observe(pending, signal));
  } finally {
    fixture.state.provider = 'telegram';
  }
  assert.equal(fixture.state.lookups, before);
}
async function generationAfterLookup(
  fixture: GatewayFixture,
  prepared: (target: GatewayScenario) => Promise<object>,
  authorizations: WeakMap<object, DeliveryAttemptSnapshot>,
): Promise<void> {
  const scenario = await fixture.seed();
  const facade = fixture.app.get(DeliveryObservationFacade);
  const observation = await facade.observe(await prepared(scenario), new AbortController().signal);
  const plan = facade.planObservation(observation);
  const authorization = Object.freeze({});
  authorizations.set(authorization, plan.snapshot);
  await fixture.auth.database.admin.query(
    'UPDATE connections.accounts SET account_generation=account_generation+1 WHERE tenant_id=$1 AND id=$2',
    [scenario.record.tenantId, scenario.record.accountId],
  );
  const request = {
    ...(await fixture.request(scenario)),
    operationId: plan.operationId,
    locks: plan.locks,
  };
  await assert.rejects(
    fixture.runner.run(request, (scope) => facade.consume(scope, authorization, observation)),
  );
}
export async function runDeliveryCases(
  fixture: GatewayFixture,
): Promise<{ name: string; passed: boolean }[]> {
  const authorizations = new WeakMap<object, DeliveryAttemptSnapshot>();
  const prepared = preparation(fixture, authorizations);
  const scenario = await fixture.seed();
  await lookupCases(fixture, scenario, prepared, authorizations);
  await generationAfterLookup(fixture, prepared, authorizations);
  await historicalCase(fixture, scenario);
  await mutatedProviderCase(fixture, prepared);
  return deliveryCaseNames.map((name) => ({ name, passed: true }));
}
