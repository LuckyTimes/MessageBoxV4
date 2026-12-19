import { CabinetSsoFacade, DialogEmbedFacade } from '#modules/integrations';
import { LocalOriginalSessionFacade, type LocalAuthenticationFacade } from '#modules/identity';
import { AccessAuthentication } from '../../src/modules/access/application/access-authentication.js';

function denied(): never {
  throw new Error('Foreign authentication is outside local fixture');
}
/** Only local-cookie authentication is exercised here; foreign proofs always deny. */
class ClosedCabinet extends CabinetSsoFacade {
  bootstrap(): never {
    return denied();
  }
  launch(): never {
    return denied();
  }
  externalRevokeProof(): never {
    return denied();
  }
  exchangeProof(): never {
    return denied();
  }
  bearerProof(): never {
    return denied();
  }
  owns(): boolean {
    return false;
  }
  resolve(): never {
    return denied();
  }
  revalidate(): never {
    return denied();
  }
  issue(): never {
    return denied();
  }
  exchange(): never {
    return denied();
  }
  requireSession(): never {
    return denied();
  }
  currentLocal(): never {
    return denied();
  }
  revoke(): never {
    return denied();
  }
}
class ClosedDialog extends DialogEmbedFacade {
  launch(): never {
    return denied();
  }
  code(): never {
    return denied();
  }
  bearer(): never {
    return denied();
  }
  owns(): boolean {
    return false;
  }
  resolve(): never {
    return denied();
  }
  revalidateAdmission(): never {
    return denied();
  }
  current(): never {
    return denied();
  }
  issue(): never {
    return denied();
  }
  exchange(): never {
    return denied();
  }
  transition(): never {
    return denied();
  }
}
class ClosedOriginal extends LocalOriginalSessionFacade {
  subject(): null {
    return null;
  }
  capture(): never {
    return denied();
  }
  recover(): never {
    return denied();
  }
  owns(): boolean {
    return false;
  }
  resolve(): never {
    return denied();
  }
  revalidate(): never {
    return denied();
  }
}
export function deliveryLocalAuthentication(
  local: LocalAuthenticationFacade,
): AccessAuthentication {
  return new AccessAuthentication(
    local,
    new ClosedCabinet(),
    new ClosedDialog(),
    new ClosedOriginal(),
  );
}
