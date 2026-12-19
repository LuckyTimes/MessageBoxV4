# Browser reference for MessageBox SDK 1.0.0

Import `createMessageBox` from the root of the locally admitted `@messagebox/browser-sdk` archive. The package provides ESM and TypeScript declarations. This example uses the dialog HTTP v1 launch DTO and frame-event schema v1. Check the exact archive and contract revision for your integration. An incompatible frame schema closes the current client. Follow D04 versioning for upgrades and breaking changes. [D04 SDK distribution](../../memory/decisions/0067-messagebox-sdk-distribution.md) · [SDK package reference](../../packages/messagebox-sdk/README.md)

Use an HTTPS parent and a distinct exact HTTPS MessageBox origin, with any admitted port and without a path or trailing slash. The browser must support credentialless iframes. The first-party backend chooses the active mapping and permitted dialog. `mount(bootstrap)` accepts the approved dialog DTO from that backend. `openDialog(load)` requests fresh authority for a selected dialog. It aborts the previous work and removes the previous frame. The DTO has `reference`, `code`, `expiresAt`, `purpose: 'dialog'` and `parentOrigin`. Pass it to the SDK in memory.

`confirmDialogPeer(reference, correlation, signal)` calls the host's authenticated backend. The backend checks the host session, retrieves its saved grant and signs the SDK correlation. Return `true` only after MessageBox acknowledges that binding with HTTP 204 from `sdk-confirm`. The renderer must then send events to the exact approved parent origin. The SDK checks the sender origin, current frame window, correlation, version and strict event shape. Correlation carries no authorization. The parent never receives the iframe bearer. [Server reference](server-reference.md)

## First-party UI example

Point `launchUrl` at the fixed first-party POST endpoint running the PHP reference. Pass the session's CSRF token from the host page. The two host actions share this endpoint and session. The host chooses the dialog and signs the assertions. `show` updates the host UI from safe states, for example via `textContent`. [Server reference](server-reference.md#php-example)

```ts
import {
  createMessageBox,
  type MessageBoxMountResult,
} from '@messagebox/browser-sdk';

export function dialogReference(options: {
  container: HTMLElement;
  messageBoxOrigin: string;
  launchUrl: URL;
  csrf: string;
  show: (state: 'loading' | 'closed' | MessageBoxMountResult['status']) => void;
}) {
  const { container, messageBoxOrigin, launchUrl, csrf, show } = options;
  if (launchUrl.origin !== window.location.origin || launchUrl.username || launchUrl.password) {
    throw new TypeError('A first-party launch endpoint is required');
  }
  const endpoint = launchUrl.href;
  function post(body: Record<string, unknown>, signal: AbortSignal) {
    return fetch(endpoint, {
      method: 'POST',
      credentials: 'same-origin',
      cache: 'no-store',
      redirect: 'error',
      referrerPolicy: 'no-referrer',
      signal,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, csrf }),
    });
  }
  let generation = 0;
  let disposed = false;
  const client = createMessageBox({
    container,
    origin: messageBoxOrigin,
    async confirmDialogPeer(reference, correlation, signal) {
      const response = await post({ action: 'confirm-sdk-dialog', reference, correlation }, signal);
      if (response.status === 204) return true;
      if ([400, 401, 403, 404, 409, 410].includes(response.status)) return false;
      throw new Error('Confirmation outcome unknown');
    },
    onEvent(event) {
      if (disposed || event.type === 'ready') return;
      show(event.type === 'error' ? 'frame_error' : event.type);
    },
  });

  async function run(start: () => Promise<MessageBoxMountResult>) {
    if (disposed) return { status: 'closed' } satisfies MessageBoxMountResult;
    const current = ++generation;
    show('loading');
    const result = await start();
    if (!disposed && current === generation) show(result.status);
    return result;
  }

  return {
    mount: (bootstrap: unknown) => run(() => client.mount(bootstrap)),
    openDialog: (dialog: string) =>
      run(() =>
        client.openDialog(async (signal) => {
          const response = await post({ action: 'launch-sdk-dialog', dialog }, signal);
          if ([400, 401, 403].includes(response.status)) return undefined;
          if (response.status !== 201) throw new Error('Launch outcome unknown');
          const bootstrap: unknown = await response.json();
          return bootstrap;
        }),
      ),
    dispose() {
      if (disposed) return;
      disposed = true;
      ++generation;
      client.dispose();
      show('closed');
    },
  };
}
```

Catch construction errors in the host UI and show a configuration or environment error. Use an explicit user action to select a dialog. Dispose on component unmount, account/context switch, or external logout and remove protected host UI immediately. Server-side revoke and confirmation belong to the backend. The SDK's local cancellation can occur after an upstream submission has committed.

| UI state or result | Host behavior |
| --- | --- |
| `loading` | Keep the previous protected UI hidden and wait for the current handshake. Startup defaults to 10,000 ms from the start of the operation. |
| `ready` | Present only the currently admitted frame. A ready event confirms the peer handshake. |
| `invalid_bootstrap` | Show dialog unavailable for a known denial, or have the backend check the returned DTO and deadline. |
| `peer_unavailable`, `unsupported_environment` | Keep the frame absent. Explain the unavailable profile or browser. If authority was already issued, reconcile it before a fresh launch. |
| `frame_error`, `protocol_incompatible` | Clear the view and show a safe error. An `error` event exposes its stable `errorCode` and an optional diagnostic correlation ID. Keep raw responses and launch material out of UI and logs. |
| `expired`, `revoked` | Clear the view. Reauthenticate and use current server authorization before an explicit new launch with a new client. |
| `outcome_unknown` | Close the view and wait for backend reconciliation, confirmed withdrawal, or the applicable hard deadline. Do not automatically replay issuance or exchange. |
| `cancelled`, `closed` | Ignore superseded results. Dispose is repeatable and subsequent operations on the disposed client stay closed. Treat unresolved upstream work as pending. |

## Current runtime boundary

The synthetic protocol peer exercises the package in Chromium with third-party cookies restricted and unrestricted. A separate synthetic run with the SDK 1.0.0 archive, HTTP v1 and event schema v1 verified the published dialog renderer and Page on Chromium 156.0.8078.80. The host issues through HTTP v1 `sdk-launch` and binds the reference, SDK instance, generation and nonce through `sdk-confirm`. The published renderer and Page handled the one-use exchange and lifecycle events. The trusted host backend can issue the SDK grant and confirm the exact frame correlation with HTTP v1. Connect the application-supplied adapter to these routes through the authenticated host backend. Until an adapter is configured the SDK reports `peer_unavailable`. The cabinet frame and two-proof renewal remain outside the SDK 1.0.0 dialog profile. The ordinary first-party cabinet login stays available through its own entry point. In an unsupported browser, show the unavailable state without substituting an ambient credential. [Dialog SDK HTTP v1](server-reference.md#dialog-sdk-http-v1)

The launch code is carried by the existing one-use dialog navigation. Keep that URL out of telemetry. The renderer clears it before exchange. The SDK attaches no launch URL to the parent element and accepts no tokens, assertions or message data in lifecycle events.

Firefox, Safari and earlier browser versions require their own evidence. External backend interoperability, external IdP or provider checks, and release publication have separate acceptance.
