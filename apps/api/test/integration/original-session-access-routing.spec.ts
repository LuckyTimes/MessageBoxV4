import { expect, it } from 'vitest';
import { AccessAuthentication } from '../../src/modules/access/application/access-authentication.js';
import type { AccessContextRequest } from '#modules/access';
import type { CabinetSsoFacade, DialogEmbedFacade } from '#modules/integrations';
import type { LocalAuthenticationFacade, LocalOriginalSessionFacade } from '#modules/identity';

function unused(): never {
  throw new Error('Authentication is outside this routing-only test');
}
const cookie = {},
  cabinet = {},
  dialog = {},
  original = {};
function selector(expected: object, proof: unknown, actorId: string) {
  if (proof !== expected) throw new Error('Unknown proof');
  return { tenantId: 'tenant', actorId };
}
const local: LocalAuthenticationFacade = {
  verifyCookie: unused,
  revalidate: unused,
  resolve: (proof) => selector(cookie, proof, 'cookie'),
};
const full: CabinetSsoFacade = {
  bootstrap: unused,
  launch: unused,
  externalRevokeProof: unused,
  exchangeProof: unused,
  bearerProof: unused,
  revalidate: unused,
  issue: unused,
  exchange: unused,
  requireSession: unused,
  currentLocal: unused,
  revoke: unused,
  owns: (proof) => proof === cabinet,
  resolve: (proof) => selector(cabinet, proof, 'cabinet'),
};
const embedded: DialogEmbedFacade = {
  launch: unused,
  code: unused,
  bearer: unused,
  revalidateAdmission: unused,
  current: unused,
  issue: unused,
  exchange: unused,
  transition: unused,
  owns: (proof) => proof === dialog,
  resolve: (proof) => selector(dialog, proof, 'dialog'),
};
const background: LocalOriginalSessionFacade = {
  capture: unused,
  recover: unused,
  revalidate: unused,
  owns: (proof) => proof === original,
  resolve: (proof) => selector(original, proof, 'original'),
};
const authentication = new AccessAuthentication(local, full, embedded, {
  owns: background.owns.bind(background),
  resolve: background.resolve.bind(background),
  revalidate: background.revalidate.bind(background),
  subject: () => null,
});
const cases = [
  ['local_cookie', cookie, 'cookie'],
  ['full_iframe', cabinet, 'cabinet'],
  ['dialog_iframe', dialog, 'dialog'],
  ['original_session_background', original, 'original'],
] satisfies readonly (readonly [AccessContextRequest['kind'], object, string])[];
it.each(cases)(
  'retains exact %s routing without any cross-purpose acceptance',
  (kind, proof, actorId) => {
    expect(authentication.resolve(proof)).toEqual({ tenantId: 'tenant', actorId });
    for (const [other] of cases) expect(authentication.accepts(other, proof)).toBe(other === kind);
    expect(authentication.accepts('platform', proof)).toBe(false);
  },
);
it('never treats routing-only clone objects as a principal selector', () => {
  expect(() => authentication.resolve({ ...original })).toThrow('Unknown proof');
  expect(() => authentication.resolve({ ...cabinet })).toThrow('Unknown proof');
  expect(() => authentication.resolve({ ...dialog })).toThrow('Unknown proof');
});
