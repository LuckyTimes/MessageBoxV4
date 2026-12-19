import { createHmac, createSecretKey, randomBytes, type KeyObject } from 'node:crypto';
import type { LocalMutationHeaders } from '#modules/identity';
import {
  RealtimeAccessDeniedError,
  RealtimeBrokerUnavailableError,
  isRealtimeDenial,
  RealtimeCapabilityIssuer,
  type RealtimeBrokerCapability,
  type RealtimeCapabilityRequest,
  type RealtimeCapabilityScope,
} from '../domain/realtime.js';
import type { RealtimeControl } from '../application/realtime.js';

const prepareCapability = Symbol('prepare-current-realtime-capability');
type PreparedCapability = Readonly<{
  expiresAt: number;
  release(): Promise<RealtimeBrokerCapability>;
}>;
type Binding = Readonly<
  Pick<RealtimeCapabilityScope, 'tenantId' | 'actorId' | 'sessionId' | 'channel'> & {
    subject: string;
  }
>;
type CentrifugoCapabilityOptions = Readonly<{
  signingKey: Uint8Array;
  issuer: string;
  audience: string;
  ttlSeconds: number;
  bindGrant?: (handle: object, subject: string) => void;
  persistGrant?: (handle: object, binding: Binding) => Promise<void>;
}>;

function encode(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString('base64url');
}

export class CentrifugoCapabilities extends RealtimeCapabilityIssuer {
  readonly #key: KeyObject;
  private readonly issuer: string;
  private readonly audience: string;
  private readonly ttlSeconds: number;
  private readonly bindGrant: CentrifugoCapabilityOptions['bindGrant'];
  private readonly persistGrant: CentrifugoCapabilityOptions['persistGrant'];

  constructor({
    signingKey,
    issuer,
    audience,
    ttlSeconds,
    bindGrant,
    persistGrant,
  }: CentrifugoCapabilityOptions) {
    super();
    if (
      signingKey.byteLength < 32 ||
      issuer.trim().length === 0 ||
      audience.trim().length === 0 ||
      !Number.isSafeInteger(ttlSeconds) ||
      ttlSeconds <= 0
    )
      throw new RangeError('Invalid Centrifugo capability settings.');
    this.#key = createSecretKey(signingKey);
    this.issuer = issuer;
    this.audience = audience;
    this.ttlSeconds = ttlSeconds;
    this.bindGrant = bindGrant;
    this.persistGrant = persistGrant;
  }

  issue(scope: RealtimeCapabilityScope, grantHandle?: object): RealtimeBrokerCapability {
    if (this.persistGrant) throw new RealtimeBrokerUnavailableError();
    return this.sign(scope, grantHandle).capability;
  }

  [prepareCapability](scope: RealtimeCapabilityScope, handle: object): PreparedCapability {
    const { capability, subject } = this.sign(scope, handle);
    const persist = this.persistGrant;
    if (!persist) throw new RealtimeBrokerUnavailableError();
    const { tenantId, actorId, sessionId, channel } = scope;
    return {
      expiresAt: capability.expiresAt,
      release: async () => {
        await persist(handle, { tenantId, actorId, sessionId, channel, subject });
        if (capability.expiresAt <= Date.now()) throw new RealtimeAccessDeniedError();
        return capability;
      },
    };
  }

  private sign(scope: RealtimeCapabilityScope, grantHandle?: object) {
    const issuedAt = Math.floor(Date.now() / 1000);
    // Centrifugo uses whole seconds. Round down so the capability never outlives the grant.
    const expiry = Math.min(issuedAt + this.ttlSeconds, Math.floor(scope.expiresAt / 1000));
    if (!Number.isSafeInteger(expiry) || expiry <= issuedAt) throw new RealtimeAccessDeniedError();

    const { channel, tenantId, actorId, sessionId, binding, accessRevision, tabProof } = scope;
    const identity = [tenantId, actorId, sessionId, binding, channel, accessRevision, tabProof];
    const subject = createHmac('sha256', this.#key)
      .update('messagebox:centrifugo:subject\0')
      .update(JSON.stringify(identity))
      .digest('base64url');
    const header = encode({ alg: 'HS256', typ: 'JWT' });
    const payload = encode({
      iss: this.issuer,
      aud: this.audience,
      sub: subject,
      channels: [channel],
      iat: issuedAt,
      exp: expiry,
      jti: randomBytes(32).toString('base64url'),
    });
    const signed = `${header}.${payload}`;
    const signature = createHmac('sha256', this.#key).update(signed).digest('base64url');
    if (this.bindGrant) {
      if (grantHandle === undefined) throw new RealtimeAccessDeniedError();
      this.bindGrant(grantHandle, subject);
    }
    return { subject, capability: { token: `${signed}.${signature}`, expiresAt: expiry * 1000 } };
  }
}

export async function issueRealtimeCapability(
  control: RealtimeControl,
  headers: LocalMutationHeaders,
  { subscriptionProof, tabProof }: RealtimeCapabilityRequest,
  issuer: CentrifugoCapabilities,
): Promise<RealtimeBrokerCapability> {
  if (!tabProof) throw new RealtimeAccessDeniedError();
  let prepared: PreparedCapability | undefined;
  await control.resume(headers, subscriptionProof, {
    tabProof,
    admit(
      { tenantId, actorId, sessionId, binding },
      { channel, accessRevision, expiresAt, subscription },
    ) {
      try {
        const scope = {
          channel,
          accessRevision,
          expiresAt,
          tenantId,
          actorId,
          sessionId,
          binding,
          tabProof,
        };
        prepared = issuer[prepareCapability](scope, subscription);
        return prepared.expiresAt;
      } catch (error: unknown) {
        if (isRealtimeDenial(error)) throw error;
        throw new RealtimeBrokerUnavailableError();
      }
    },
  });
  if (!prepared) throw new RealtimeBrokerUnavailableError();
  try {
    // The second current-grant transaction either commits the exact subject or denies stale issuance.
    return await prepared.release();
  } catch (error: unknown) {
    if (isRealtimeDenial(error)) throw error;
    throw new RealtimeBrokerUnavailableError();
  }
}
