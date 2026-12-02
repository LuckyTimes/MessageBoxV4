import { Injectable } from '@nestjs/common';
import { createPublicKey, verify } from 'node:crypto';
import { z } from 'zod';
import {
  MessageBoxDialogAssertion,
  MessageBoxDialogSdkConfirmAssertionV1,
  MessageBoxDialogSdkLaunchAssertionV1,
} from '@app/contracts';
import { DialogAssertionVerifier } from '../application/dialog-embed-api.port.js';
import type { IntegrationTrust } from '../application/integration-admin.port.js';
import { DialogDenied } from '../domain/dialog-embed-api.js';
const headerSchema = z.strictObject({
  alg: z.literal('RS256'),
  typ: z.literal('JWT').optional(),
  kid: z.string().min(1).max(256).optional(),
});
function decode(value: string): unknown {
  if (!/^[A-Za-z0-9_-]+$/.test(value)) throw new DialogDenied();
  const bytes = Buffer.from(value, 'base64url');
  if (bytes.toString('base64url') !== value) throw new DialogDenied();
  let text: string;
  let parsed: unknown;
  try {
    text = new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes);
    parsed = JSON.parse(text);
  } catch {
    throw new DialogDenied();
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
  if (typeof key !== 'string' || !object || object.has(key)) throw new DialogDenied();
  object.add(key);
}
function requireTimes(claim: MessageBoxDialogAssertion): void {
  const now = Date.now() / 1000;
  if (
    claim.exp <= now ||
    claim.exp <= claim.iat ||
    claim.exp - claim.iat > 300 ||
    claim.iat > now + 30
  )
    throw new DialogDenied();
  if (claim.nbf !== undefined && (claim.nbf > now + 30 || claim.nbf > claim.exp))
    throw new DialogDenied();
}
function requireProfile(claim: MessageBoxDialogAssertion, trust: IntegrationTrust): void {
  if (claim.iss !== trust.config.issuer || claim.aud !== trust.config.dialogAudience)
    throw new DialogDenied();
  requireTimes(claim);
}
function requireSignature(
  input: Readonly<{ header: string; payload: string; signature: string }>,
  publicKey: string,
): void {
  const key = createPublicKey(publicKey);
  if (key.asymmetricKeyType !== 'rsa' || (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048)
    throw new DialogDenied();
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
    throw new DialogDenied();
}
function parts(jwt: string): readonly [string, string, string] {
  const values = jwt.split('.');
  const [header, payload, signature] = values;
  if (values.length !== 3 || !header || !payload || !signature) throw new DialogDenied();
  return [header, payload, signature];
}
const profiles = {
  legacy: MessageBoxDialogAssertion,
  'sdk-launch': MessageBoxDialogSdkLaunchAssertionV1,
  'sdk-confirm': MessageBoxDialogSdkConfirmAssertionV1,
};

function requireSdkScope(
  claim: MessageBoxDialogSdkLaunchAssertionV1 | MessageBoxDialogSdkConfirmAssertionV1,
  trust: IntegrationTrust,
): void {
  if (
    claim.integrationId !== trust.integrationId ||
    claim.integrationRevision !== trust.revision ||
    !trust.config.origins.includes(claim.parentOrigin)
  )
    throw new DialogDenied();
}

@Injectable()
export class RsaDialogAssertionVerifier extends DialogAssertionVerifier {
  subject(jwt: string, profile: keyof typeof profiles = 'legacy'): string {
    const result = profiles[profile].safeParse(decode(parts(jwt)[1]));
    if (!result.success) throw new DialogDenied();
    return result.data.sub;
  }
  verify(jwt: string, trust: IntegrationTrust): MessageBoxDialogAssertion {
    return this.authenticate(jwt, trust, MessageBoxDialogAssertion);
  }

  verifySdkLaunch(jwt: string, trust: IntegrationTrust): MessageBoxDialogSdkLaunchAssertionV1 {
    const claim = this.authenticate(jwt, trust, MessageBoxDialogSdkLaunchAssertionV1);
    requireSdkScope(claim, trust);
    return claim;
  }

  verifySdkConfirm(jwt: string, trust: IntegrationTrust): MessageBoxDialogSdkConfirmAssertionV1 {
    const claim = this.authenticate(jwt, trust, MessageBoxDialogSdkConfirmAssertionV1);
    requireSdkScope(claim, trust);
    return claim;
  }

  private authenticate<T extends MessageBoxDialogAssertion>(
    jwt: string,
    trust: IntegrationTrust,
    schema: z.ZodType<T>,
  ): T {
    const [encodedHeader, payload, signature] = parts(jwt);
    const header = headerSchema.safeParse(decode(encodedHeader));
    const assertion = schema.safeParse(decode(payload));
    if (!header.success || !assertion.success) throw new DialogDenied();
    const claim = assertion.data;
    requireProfile(claim, trust);
    const keys = trust.config.keys.filter(
      (key) => header.data.kid === undefined || key.id === header.data.kid,
    );
    if (keys.length !== 1 || !/^[A-Za-z0-9_-]+$/.test(signature)) throw new DialogDenied();
    const configured = keys[0];
    if (!configured) throw new DialogDenied();
    requireSignature({ header: encodedHeader, payload, signature }, configured.publicKey);
    return claim;
  }
}
