# MessageBox Browser SDK

Local version 1.0.0 for the dialog iframe profile. Import
`createMessageBox` from `@messagebox/browser-sdk`. The package root exports
ESM and TypeScript declarations. Use the local archive
`messagebox-browser-sdk-1.0.0.tgz` with SHA-256
`1e0ef72a527f3e2a95ed41b035218c4acc4d0a3adba5a7a499f095be29445ab2`.
The release manifest identifies the exact contracts and companion reference guides.
This edition of the guide documents the published HTTP adapter for the existing archive.

## Dialog lifecycle

```ts
import { createMessageBox } from '@messagebox/browser-sdk';

const client = createMessageBox({
  container,
  origin: 'https://messagebox.example.test',
  confirmDialogPeer,
  onEvent: (event) => updateLifecycleIndicator(event.type),
});

const mounted = await client.mount(serverApprovedDialogBootstrap);
const replaced = await client.openDialog(loadAnotherApprovedDialog);
client.dispose();
```

`container` is an element in a secure HTTPS parent document. Set `origin` to
the exact, distinct MessageBox HTTPS origin with no path or trailing slash.
`mount` takes the existing `MessageBoxDialogLaunchResponse`. Its purpose must
be `dialog`, its parent origin must equal the current document's origin and its
launch material must still be valid. `openDialog(load)` calls `load(signal)`
once for a freshly authorized response from the integrator's trusted backend.
A known denial can return no DTO. A rejected request reports `outcome_unknown`.
The caller owns the binding between user selection and its backend authorization.

`confirmDialogPeer(reference, correlation, signal)` calls the integrator's
authenticated first-party backend. The backend retrieves the saved grant from
that session, checks current dialog permission and signs the correlation for
`sdk-confirm`. Resolve `true` only on HTTP 204. Return `false` for a
known refusal and throw on an unknown outcome. Without a confirmation adapter
the SDK returns `peer_unavailable` before it requests a launch or navigates.

Each client owns a single credentialless iframe. One operation replaces the
previous operation and removes its iframe immediately. The SDK cancels pending
work using an `AbortSignal`. The frame navigates once to `/embed/launch` using
the reviewed dialog code query. The code is absent from the embedding element's
attributes, the iframe omits credentials and referrer, and the renderer clears
its launch URL before exchange. The client sends no frame messages.

Only reviewed schema-v1 `ready`, `error`, `expired` and `revoked` events are
passed to `onEvent`. The receiver checks exact origin, current frame, instance,
generation and request nonce. Error events carry a stable error code and an
optional UUID diagnostic correlation ID. A correlated incompatible event
protocol closes the client. `expired`, `revoked` and a verified frame error
remove the iframe and close the client. Use fresh server authority before
creating a new client.

Mount returns a local status. `ready` means the admitted peer announced
readiness. `invalid_bootstrap`, `peer_unavailable`, and
`unsupported_environment` leave the container free of this client's frame.
`frame_error`, `expired`, `revoked`, and `protocol_incompatible` report a
closed authority or handshake. `timeoutMs` defaults to 10,000 ms and measures
startup from the initial request through the handshake. After `outcome_unknown`,
the trusted backend must reconcile and confirm the owning recovery or revoke
before issuing fresh authority. Launch and exchange have no automatic retry.
Replacement or disposal resolves pending work as `cancelled`. Repeated disposal
is safe and subsequent operations resolve `closed`. Disposal is immediate local
teardown. The backend separately owns revocation and confirmation according to
D03. The dialog route set currently has no owning public revoke endpoint for
this client to call.

## Trusted server and D03

The integrator's backend derives external identity from its own authenticated
session. It checks CSRF for its session-cookie actions and checks business
access to the selected dialog before sending privileged requests to MessageBox.
Integration credentials and assertion signing remain on that backend. Per D03,
issuer, audience, current mapping, membership, role, integration and dialog ACL
are enforced server-side. The host's selection conveys no such authority.

The backend sends a signed `dialog_sdk_launch_v1` assertion with the
authorized subject UUID and parent origin to `POST /api/v1/dialog-embed/sdk-launch`.
HTTP 201 returns the one-use bootstrap. The backend saves the grant in the host
session and sends the bootstrap to the SDK. It confirms the frame correlation
through `POST /api/v1/dialog-embed/sdk-confirm` with the stored code and
a signed `dialog_sdk_confirm_v1` assertion. Both routes require Integration
authorization and a distinct assertion/jti for each new operation. Only an
explicit recovery of the same confirmation reuses its signed request.

The frame exchanges the code once at `POST /api/v1/dialog-embed/exchange`.
The code expires within 60 seconds. The bearer stays in frame memory and
expires by the earlier of assertion expiry or 900 seconds after exchange.
For a separate tab, a user action starts a fresh legacy `dialog-embed/launch`
from the authorized backend. To withdraw dialog access, an authorized tenant
administrator disables the mapping and reads back the new revision. This
withdraws all sessions for that mapping. A lost exchange response closes
the view pending reconciliation or hard expiry.

The separate D03 cabinet API accepts `POST /api/v1/cabinet-sso/launch` and
`POST /api/v1/cabinet-sso/revoke` from the trusted backend with the Integration
authorization scheme. They take `MessageBoxCabinetLaunchRequest` and
`MessageBoxCabinetRevokeRequest`, respectively. The cabinet purpose, mapping
and external-session lineage are checked on the server. Cabinet mount and two-proof renewal remain closed for this SDK profile.

## Compatibility and change history

| Surface                   | Verified tuple                                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| SDK package               | 1.0.0, ESM root entry with declarations                                                                                               |
| Dialog HTTP               | v1, SDK launch/confirmation and one-use dialog exchange                                                                                         |
| Lifecycle events          | v1 strict `MessageBoxFrameEvent`                                                                                                      |
| Browser                   | Headless Chromium 156.0.8078.80, secure context, credentialless iframe, with third-party-cookie restriction both enabled and disabled |
| Build and consumer checks | Node 26.13.0, TypeScript 6.0.3, pnpm 12.16.1, Vite 8.3.5                                                                              |

The first-party PHP reference was exercised on PHP 8.5.12 with OpenSSL.
Firefox, Safari, earlier browser releases and external SSO await acceptance. An environment without credentialless frames
fails closed. Server-side runtime support is governed by its own integration
and API contract.

1.0.0 provides the scoped dialog mount, replacement, cancellation and
safe lifecycle events. Migration from the V3 internal client requires a trusted
backend, exact launch response, and admitted renderer correlation. Versions
follow D04. A change to the public signature or lifecycle contract requires
a major SDK version. HTTP and frame protocol versions are tracked independently.
Pin the SDK, HTTP major, contracts digest and frame-event major together.
Compatible additions use a minor SDK version. Compatible fixes use a patch.
A breaking HTTP or frame change requires a new major or an approved HTTP
migration. The local release manifest records the tested tuple. Registry
distribution is a separate release decision.

The server and browser reference guides accompany the archive under
`docs/integrations/`. They include the PHP first-party endpoint, the browser
adapter and the recovery rules for an uncertain response.
