import { DeliveryRetryAuthorization } from '../../dist/modules/messaging/application/delivery-recovery.repository.js';
import { DeliveryObservationRepository } from '../../dist/modules/messaging/application/delivery-observations.js';
import { DeliveryRecoveryRepository } from '../../dist/modules/messaging/application/delivery-recovery.repository.js';
import { z } from 'zod';
import { DeliveryObservationTransport } from '../../dist/modules/connections/domain/delivery-observation.js';
import { DeliveryRecoveryFacade } from '../../dist/modules/messaging/index.js';
const commandSchema = z.strictObject({
  type: z.literal('delivery'),
  action: z.enum(['lookup', 'receive', 'reconcile']),
  outcome: z.enum(['accepted', 'delivered', 'failed', 'unavailable', 'timeout']).optional(),
  event: z.unknown().optional(),
  messageId: z.uuid().optional(),
  cookie: z.string().optional(),
  csrf: z.string().optional(),
  retryable: z.boolean().optional(),
  externalId: z.string().nullable().optional(),
});
/** Fixed synthetic transport; opaque references are minted only in this local test process.
 * Exercises actual Connections admission; this is not an SDK or dispatch-worker attestation. */
export class DeliveryNativeControl {
  constructor(app, emit, races) {
    this.races = races;
    this.app = app;
    this.emit = emit;
    this.lookupResult = null;
    this.references = new WeakMap();
    this.lookups = 0;
  }
  install() {
    const authorization = this.app.get(DeliveryRetryAuthorization);
    const originalAuthorization = authorization.authorizeRetry.bind(authorization);
    authorization.authorizeRetry = async (scope, input) => {
      await originalAuthorization(scope, input);
      await this.races.authorized(scope, 'send');
    };
    this.trace(this.app.get(DeliveryObservationRepository), 'apply');
    this.trace(this.app.get(DeliveryRecoveryRepository), 'retry');
    const transport = this.app.get(DeliveryObservationTransport);
    transport.lookup = (snapshot, signal) => this.lookup(snapshot, signal);
    transport.verifyEvent = (reference) => Promise.resolve(this.references.get(reference) ?? null);
  }
  trace(owner, method) {
    const original = owner[method].bind(owner);
    owner[method] = async (...args) => {
      const at = Date.now();
      this.emit({ type: 'delivery-result', result: { phase: method, stage: 'begin' } });
      try {
        const result = await original(...args);
        this.emit({
          type: 'delivery-result',
          result: { phase: method, stage: 'end', elapsed: Date.now() - at },
        });
        return result;
      } catch (error) {
        this.emit({
          type: 'delivery-result',
          result: {
            phase: method,
            stage: 'error',
            elapsed: Date.now() - at,
            errorClass: error?.constructor?.name,
          },
        });
        throw error;
      }
    };
  }
  async lookup(snapshot, signal) {
    this.lookups++;
    this.emit({
      type: 'delivery-result',
      result: {
        operation: 'lookup',
        count: this.lookups,
        providerKey: snapshot.providerKey,
        attemptId: snapshot.attemptId,
      },
    });
    const source = this.lookupResult;
    if (!source || source.outcome === 'unavailable') return null;
    if (source.outcome === 'timeout') {
      await new Promise((resolve) => signal.addEventListener('abort', resolve, { once: true }));
      return null;
    }
    return {
      snapshot,
      issuerId: 'controlled-local-provider',
      eventId: 'native-lookup-ignored',
      externalId: source.externalId ?? null,
      outcome: source.outcome,
      failureReason: source.outcome === 'failed' ? 'provider_failed' : null,
      failureRetryable: source.outcome === 'failed' && source.retryable === true,
      deliverySupported: source.outcome === 'delivered' ? true : null,
      deliveryNote: null,
    };
  }
  async dispatch(raw) {
    const input = commandSchema.parse(raw);
    if (input.action === 'lookup') this.lookupResult = Object.freeze(input);
    else await this.recover(input);
    this.emit({ type: 'armed' });
  }
  async recover(input) {
    const facade = this.app.get(DeliveryRecoveryFacade);
    const headers = {
      cookie: input.cookie,
      csrfToken: input.csrf,
      origin: 'https://user-policy.example.invalid',
    };
    try {
      let result;
      if (input.action === 'receive') {
        const reference = Object.freeze({});
        this.references.set(reference, Object.freeze(input.event));
        result = await facade.receive(headers, reference, AbortSignal.timeout(12000));
        this.references.delete(reference);
      } else {
        const current = await facade.reconcile(
          headers,
          input.messageId,
          AbortSignal.timeout(12000),
        );
        result = {
          status: current.projection.status,
          currentAttemptId: current.origin.currentAttemptId,
        };
      }
      this.emit({
        type: 'delivery-result',
        result: { operation: input.action, ok: true, ...result },
      });
    } catch (error) {
      const code =
        typeof error?.code === 'string' && /^[A-Z_]+$/u.test(error.code) ? error.code : 'DENIED';
      this.emit({ type: 'delivery-result', result: { operation: input.action, ok: false, code } });
    }
  }
}
