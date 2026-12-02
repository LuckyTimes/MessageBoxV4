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

type CentrifugoCapabilityOptions = Readonly<{
  signingKey: Uint8Array;
  issuer: string;
  audience: string;
  ttlSeconds: number;
  bindGrant?: (handle: object, subject: string) => void;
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

  constructor({
    signingKey,
    issuer,
    audience,
    ttlSeconds,
    bindGrant,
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
  }

  issue(scope: RealtimeCapabilityScope, grantHandle?: object): RealtimeBrokerCapability {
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
    return { token: `${signed}.${signature}`, expiresAt: expiry * 1000 };
  }
}

export async function issueRealtimeCapability(
  control: RealtimeControl,
  headers: LocalMutationHeaders,
  { subscriptionProof, tabProof }: RealtimeCapabilityRequest,
  issuer: { issue(scope: RealtimeCapabilityScope, handle: object): RealtimeBrokerCapability },
): Promise<RealtimeBrokerCapability> {
  if (!tabProof) throw new RealtimeAccessDeniedError();
  let capability: RealtimeBrokerCapability | undefined;
  await control.resume(headers, subscriptionProof, {
    tabProof,
    admit(
      { tenantId, actorId, sessionId, binding },
      { channel, accessRevision, expiresAt, subscription },
    ) {
      try {
        capability = issuer.issue(
          { channel, accessRevision, expiresAt, tenantId, actorId, sessionId, binding, tabProof },
          subscription,
        );
        return capability.expiresAt;
      } catch (error: unknown) {
        if (isRealtimeDenial(error)) throw error;
        throw new RealtimeBrokerUnavailableError();
      }
    },
  });
  if (!capability) throw new RealtimeBrokerUnavailableError();
  return capability;
}
