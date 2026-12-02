import { Injectable } from '@nestjs/common';
import { createPublicKey, verify } from 'node:crypto';
import { z } from 'zod';
import { MessageBoxCabinetAssertion } from '@app/contracts';
import { CabinetAssertionVerifier } from '../application/cabinet-sso.port.js';
import type { IntegrationTrust } from '../application/integration-admin.port.js';
import { CabinetDenied } from '../domain/cabinet-sso.js';
const headerSchema = z.strictObject({
  alg: z.literal('RS256'),
  typ: z.literal('JWT').optional(),
  kid: z.string().min(1).max(256).optional(),
});
function decode(value: string): unknown {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new CabinetDenied();
  const bytes = Buffer.from(value, 'base64url');
  if (bytes.toString('base64url') !== value) throw new CabinetDenied();
  const text = bytes.toString('utf8');
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new CabinetDenied();
  }
  rejectDuplicates(text);
  return parsed;
}
function rejectDuplicates(text: string): void {
  const stack: Set<string>[] = [];
  const tokens = text.match(/"(?:\\.|[^"\\])*"|[{}[\]:,]|[^\s{}[\]:,]+/g) ?? [];
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i];
    if (token === '{') stack.push(new Set());
    if (token === '}') stack.pop();
    if (token?.startsWith('"') && tokens[i + 1] === ':') recordKey(stack, token);
  }
}
function recordKey(stack: readonly Set<string>[], token: string): void {
  const key: unknown = JSON.parse(token);
  const object = stack.at(-1);
  if (typeof key !== 'string' || !object || object.has(key)) throw new CabinetDenied();
  object.add(key);
}
function requireTimes(claim: MessageBoxCabinetAssertion): void {
  const now = Date.now() / 1000;
  if (
    claim.exp <= now ||
    claim.exp <= claim.iat ||
    claim.exp - claim.iat > 300 ||
    claim.iat > now + 30
  )
    throw new CabinetDenied();
  if (claim.nbf !== undefined && (claim.nbf > now + 30 || claim.nbf > claim.exp))
    throw new CabinetDenied();
}
function requireProfile(claim: MessageBoxCabinetAssertion, trust: IntegrationTrust): void {
  if (
    claim.iss !== trust.config.issuer ||
    claim.aud !== trust.config.cabinetAudience ||
    claim.integration_generation !== trust.revision ||
    !trust.config.logoutMode
  )
    throw new CabinetDenied();
  requireTimes(claim);
}
function requireSignature(
  input: Readonly<{ header: string; payload: string; signature: string }>,
  publicKey: string,
): void {
  const key = createPublicKey(publicKey);
  if (key.asymmetricKeyType !== 'rsa' || (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048)
    throw new CabinetDenied();
  if (
    !/^[A-Za-z0-9_-]+$/.test(input.signature) ||
    Buffer.from(input.signature, 'base64url').toString('base64url') !== input.signature ||
    !verify(
      'RSA-SHA256',
      Buffer.from(input.header + '.' + input.payload),
      key,
      Buffer.from(input.signature, 'base64url'),
    )
  )
    throw new CabinetDenied();
}
function parts(jwt: string): readonly [string, string, string] {
  const values = jwt.split('.');
  const [header, payload, signature] = values;
  if (values.length !== 3 || !header || !payload || !signature) throw new CabinetDenied();
  return [header, payload, signature];
}
@Injectable()
export class RsaCabinetAssertionVerifier extends CabinetAssertionVerifier {
  inspectSubject(jwt: string): string {
    const result = MessageBoxCabinetAssertion.safeParse(decode(parts(jwt)[1]));
    if (!result.success) throw new CabinetDenied();
    return result.data.sub;
  }
  verify(jwt: string, trust: IntegrationTrust): MessageBoxCabinetAssertion {
    const [encodedHeader, payload, signature] = parts(jwt);
    const header = headerSchema.safeParse(decode(encodedHeader));
    const assertion = MessageBoxCabinetAssertion.safeParse(decode(payload));
    if (!header.success || !assertion.success) throw new CabinetDenied();
    const claim = assertion.data;
    requireProfile(claim, trust);
    const keys = trust.config.keys.filter(
      (key) => header.data.kid === undefined || key.id === header.data.kid,
    );
    if (keys.length !== 1 || !/^[A-Za-z0-9_-]+$/.test(signature)) throw new CabinetDenied();
    const configured = keys[0];
    if (!configured) throw new CabinetDenied();
    requireSignature({ header: encodedHeader, payload, signature }, configured.publicKey);
    return claim;
  }
}
