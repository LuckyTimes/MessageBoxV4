# MessageBox Browser SDK

Local 1.0.0 candidate for the approved dialog iframe profile. Import
`createMessageBox` from `@messagebox/browser-sdk`. The package root exports
ESM and TypeScript declarations. The artifact is for local evaluation.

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

`confirmDialogPeer(reference, correlation, signal)` is a trusted integration
adapter. It resolves `true` only after the approved renderer has bound the
reference to the supplied SDK instance, generation and request nonce. The
adapter gets only the opaque reference and lifecycle correlation. Its rejection
or timeout can leave the outcome unknown. The mounted dialog ingress currently
needs an owning correlation contract and renderer integration. The candidate's
local test sets up the binding through synthetic infrastructure. Without this
adapter the SDK returns `peer_unavailable` before it requests a launch or
navigates.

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

The current legacy-compatible dialog profile uses
`POST /api/v1/dialog-embed/launch` with
`Authorization: Integration <service-credential>` and
`MessageBoxDialogLaunchRequest` (`assertion`, `parentOrigin`, `subjectId`).
`MessageBoxDialogAssertion` is RS256-signed and has `iss`, `aud`, `sub`, `iat`,
`exp`, and optional `nbf`. D03 bounds the assertion to 300 seconds from
issuance and the code to the earlier of 60 seconds or assertion expiry. The backend can return only the approved dialog launch response
(`reference`, `code`, `expiresAt`, `purpose`, `parentOrigin`) for browser
bootstrap. The renderer/iframe owns the one-use
`POST /api/v1/dialog-embed/exchange` using its exact reference and code.
Scoped authority is memory-only inside the iframe. The server caps its
deadline at the earlier of 900 seconds after exchange or assertion expiry. A consumed or uncertain exchange requires D03 recovery.
Report unknown revocation as pending until the owning backend confirms it.

The separate D03 cabinet API accepts `POST /api/v1/cabinet-sso/launch` and
`POST /api/v1/cabinet-sso/revoke` from the trusted backend with the Integration
authorization scheme. They take `MessageBoxCabinetLaunchRequest` and
`MessageBoxCabinetRevokeRequest`, respectively. The cabinet purpose, mapping
and external-session lineage are checked on the server. Cabinet mount and two-proof renewal remain closed for this SDK profile.

## Compatibility and change history

| Surface                   | Candidate tuple                                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| SDK package               | 1.0.0, ESM root entry with declarations                                                                                               |
| Dialog HTTP               | v1, legacy-compatible selected dialog profile                                                                                         |
| Lifecycle events          | v1 strict `MessageBoxFrameEvent`                                                                                                      |
| Browser                   | Headless Chromium 156.0.8078.80, secure context, credentialless iframe, with third-party-cookie restriction both enabled and disabled |
| Build and consumer checks | Node 26.13.0, TypeScript 6.0.3, pnpm 12.16.1, Vite 8.3.5                                                                              |

Firefox, Safari, previous browser releases, PHP versions, and external SSO
interop await owning evidence. An environment without credentialless frames
fails closed. Server-side runtime support is governed by its own integration
and API contract.

1.0.0 candidate adds the scoped dialog mount, replacement, cancellation and
safe lifecycle events. Migration from the V3 internal client requires a trusted
backend, exact launch response, and admitted renderer correlation. Versions
follow D04. A change to the public signature or lifecycle contract requires
a major SDK version. HTTP and frame protocol versions are tracked independently.
MB4-088 owns the setup flow and MB4-089 owns actual iframe interoperability.
MB4-087 milestone B owns the browser and server reference docs, including the
PHP reference. Local archives require separate publication approval.
