# Server reference for MessageBox HTTP v1

The integrating backend authenticates its own user and chooses the integration from that server-side session. A tenant administrator configures an enabled integration, the exact parent HTTPS origin, issuer, separate cabinet and dialog audiences, pinned RSA public key and key ID, and logout mode. The administrator also explicitly maps the opaque external subject to an existing active local user in that tenant. The same subject string may have a different mapping in another tenant. MessageBox checks the active mapping, membership, role and current resource permissions on the owning side. [D02 role and scope](../../memory/decisions/0067-messagebox-role-scope.md) · [D03 SSO protocol](../../memory/decisions/0067-messagebox-sso-protocol.md)

The PHP example uses the host application's existing authenticated session and CSRF token. Resolve its server-owned mapping and list of permitted dialogs on each request using current host policy. Each browser action carries the host CSRF token. A dialog launch also carries a permitted handle, which the host resolves to the MessageBox dialog UUID. Confirmation carries the returned reference and SDK correlation. The backend retrieves the associated code from the same host session. It supplies the integration credential, signing key and exact origins from server configuration. Keep the integration credential, signing key and assertion on the backend. Exclude launch response bodies and codes from logs, persistent browser storage and diagnostic messages. Set the PHP session cookie Secure, HttpOnly and SameSite with the host's session policy, and regenerate the session ID at login.

| Operation | Owning v1 transport |
| --- | --- |
| Cabinet launch | Backend `POST /api/v1/cabinet-sso/launch`, `Authorization: Integration <service-credential>`, JSON `{assertion, parentOrigin}`. HTTP 201 returns cabinet bootstrap. |
| Standalone dialog launch | Backend `POST /api/v1/dialog-embed/launch`, same authorization scheme, JSON `{assertion, parentOrigin, subjectId}`. HTTP 201 returns dialog bootstrap. |
| SDK dialog | The host's `launch-sdk-dialog` and `confirm-sdk-dialog` actions call `POST /api/v1/dialog-embed/sdk-launch` (201) and `POST /api/v1/dialog-embed/sdk-confirm` (204). See the signed profiles below. |
| Cabinet or dialog exchange | The admitted frame posts `{reference, code}` to its own `/api/v1/cabinet-sso/exchange` or `/api/v1/dialog-embed/exchange`. The browser supplies the MessageBox Origin on the same-origin POST. HTTP 200 returns a purpose-bound bearer to the frame. Use `credentials: 'omit'`, retain authority in memory and clear launch material before exchange. |
| Cabinet backchannel revoke | Backend `POST /api/v1/cabinet-sso/revoke` with Integration authorization and `{assertion, parentOrigin}` using the same server-owned external-session lineage and a fresh signed cabinet assertion. Accept confirmation only on HTTP 200 with `{state: 'revoked'}`. |
| Dialog access withdrawal | The loaded frame closes locally. The tenant administrator can disable the mapping through the owning integration settings, with the current revision. This withdraws access for that mapping, including other affected sessions. The dialog controller exposes no per-dialog public revoke operation. |

Both launch DTOs contain only `reference`, `code`, `expiresAt`, `purpose` and `parentOrigin`. The cabinet assertion adds `jti`, `purpose`, `integration_generation` and `external_session` to the RS256 issuer, audience, subject and time claims. The standalone dialog uses its own audience and legacy assertion. The SDK iframe uses the two signed profiles below. MessageBox limits assertion lifetime to 300 seconds. Codes expire at the earlier of issuance plus 60 seconds and assertion expiry. After exchange the cabinet bearer is capped at 300 seconds, and the dialog bearer at 900 seconds, in each case further capped by assertion expiry. Use returned deadlines. Exchange consumes a code once. Preserve separate cabinet and dialog transport scopes, including `X-MessageBox-Scope-Revision` where the dialog contract requires the current revision. Standalone password login stays in its first-party cookie and CSRF flow.

## Dialog SDK HTTP v1

The SDK 1.0.0 dialog profile uses HTTP v1 and frame-event schema v1. The host backend authenticates its own session, checks its CSRF token and resolves an allowed dialog handle to a MessageBox subject. Keep the grant with that host session until confirmation. For each S2S request send `Content-Type: application/json` and `Authorization: Integration <service-credential>` through a trusted transport. Omit Cookie and query parameters. The host browser receives only the bootstrap DTO and calls its first-party confirmation adapter. [Wire schemas](../../packages/contracts/src/messagebox/dialog-embed-api.ts) · [Browser adapter](browser-reference.md)

**Issue the SDK grant.** Sign the first object below as a compact RS256 assertion with the configured `kid`. Use the actual clock and a fresh `jti`. The time values, IDs and opaque strings throughout these examples are illustrative. Verify the configured issuer, exact dialog audience, integration revision and byte-exact parent origin. The signed `sub` identifies the external user from the host session. The signed `subjectId` identifies the permitted dialog. Both `subjectId` and `parentOrigin` must match the launch body.

```json
{
  "iss": "https://issuer.example", "aud": "messagebox-dialog", "sub": "employee-17",
  "iat": 1893456000, "exp": 1893456120, "jti": "example-launch-1",
  "purpose": "dialog_sdk_launch_v1",
  "integrationId": "11111111-1111-4111-8111-111111111111", "integrationRevision": 3,
  "externalSessionId": "22222222-2222-4222-8222-222222222222",
  "parentOrigin": "https://portal.example",
  "subjectId": "33333333-3333-4333-8333-333333333333"
}
```

`POST /api/v1/dialog-embed/sdk-launch` accepts this body and returns HTTP 201 with the following bootstrap. Supply the returned values verbatim. The server caps the code lifetime at 60 seconds and at the assertion deadline.

```json
{"assertion":"SIGNED_LAUNCH_JWT","parentOrigin":"https://portal.example","subjectId":"33333333-3333-4333-8333-333333333333"}
```

```json
{"reference":"44444444-4444-4444-8444-444444444444","code":"OPAQUE_ONE_USE_CODE","expiresAt":"2030-01-01T00:01:00.000Z","purpose":"dialog","parentOrigin":"https://portal.example"}
```

**Confirm the destination.** The SDK supplies a reference and correlation to `confirmDialogPeer`. The backend retrieves the matching grant from the current host session, validates the correlation shape and signs the second assertion. It uses its own stored code. The credential, external session, subject, revision and parent origin must still match. Sign with a distinct `jti`.

```json
{
  "iss": "https://issuer.example", "aud": "messagebox-dialog", "sub": "employee-17",
  "iat": 1893456000, "exp": 1893456120, "jti": "example-confirm-1",
  "purpose": "dialog_sdk_confirm_v1",
  "integrationId": "11111111-1111-4111-8111-111111111111", "integrationRevision": 3,
  "externalSessionId": "22222222-2222-4222-8222-222222222222",
  "parentOrigin": "https://portal.example", "reference": "44444444-4444-4444-8444-444444444444",
  "correlation": {"schemaVersion":1,"instanceId":"55555555-5555-4555-8555-555555555555","generation":1,"requestNonce":"66666666-6666-4666-8666-666666666666"}
}
```

`POST /api/v1/dialog-embed/sdk-confirm` accepts the following body. Return `true` from the browser adapter only after HTTP 204 with an empty body. The server persists one binding before acknowledging it. SDK responses carry `Cache-Control: no-store` and `Referrer-Policy: no-referrer`.

```json
{"assertion":"SIGNED_CONFIRM_JWT","code":"OPAQUE_ONE_USE_CODE"}
```

**Exchange in the frame.** Navigate the credentialless frame to the configured MessageBox origin. The renderer clears the code from the URL. Its same-origin `POST /api/v1/dialog-embed/exchange` uses `credentials: 'omit'` and the browser's MessageBox Origin. One HTTP 200 returns authority for this dialog. The frame keeps the bearer in memory.

```json
{"reference":"44444444-4444-4444-8444-444444444444","code":"OPAQUE_ONE_USE_CODE"}
```

```json
{"bearer":"OPAQUE_DIALOG_BEARER","expiresAt":"2030-01-01T00:02:00.000Z","purpose":"dialog","subjectId":"33333333-3333-4333-8333-333333333333","scopeRevision":1}
```

| Observed outcome | Host action |
| --- | --- |
| Confirmation response lost while the grant is live and awaiting exchange | Resend the exact signed confirmation and original code from the same authorized backend. An empty 204 confirms the existing binding with its original deadline. A different binding can return 409 `VERSION_CONFLICT`. |
| Issuance response lost | Keep the UI closed. Reusing the launch assertion returns 410 `LAUNCH_UNAVAILABLE` once committed. This response carries no code. Reconcile withdrawal or wait for the applicable deadline before an explicit new launch. |
| Exchange response lost | Close the affected view. Never retry exchange for a bearer. An unavailable code (410) also covers pending, expired or consumed grants and cannot identify which event occurred. Wait for confirmed withdrawal or the prior authority's hard expiry before starting again. |
| Origin, purpose or active mapping denied | Treat 403 `ACCESS_DENIED` as a terminal denial for this request. A tenant administrator can withdraw the mapping through the versioned integration settings. This affects **all** sessions covered by that mapping. |
| Dependency or transaction outcome unknown | Keep the view closed pending reconciliation. The reference or correlation alone cannot authorize recovery. |

**Open in a separate tab.** The signed-in host opens its own first-party page with `noopener`. Its backend checks the host session and dialog permission again and requests a fresh `POST /api/v1/dialog-embed/launch` with the legacy dialog assertion described in the PHP example. The new tab navigates to the configured MessageBox `/embed/launch?code=<fresh-code>` and exchanges once. It gets an independent dialog bearer. Keep the iframe's reference, code, bearer and correlation out of the handoff. The SDK-bound grant belongs to the embedded lifecycle. [D03 standalone and recovery](../../memory/decisions/0067-messagebox-sso-protocol.md)

## PHP example

Use PHP with OpenSSL and HTTPS streams. Wire this function into your first-party POST endpoint with `session_start()` and a server-owned configuration. Pass `$_SESSION` by reference under the host's session lock, the decoded JSON object (or a rejected request for malformed input), and the configuration selected from the authenticated session. The signed-in session supplies `subject`, `externalSession`, `csrf`, `cabinetAllowed`, and `dialogs` (handle to UUID). Initialize the CSRF token server-side with random bytes and give it to the first-party form or script. Keep the integration configuration and the boolean admission decisions exclusively on the backend. Use the registered integration UUID as `integrationId`, its current configuration revision as `revision` and a server-issued UUID for the SDK external session. Set `cabinetAdmitted` and `dialogAdmitted` for the profiles enabled by the host. Configure PHP with OpenSSL, trusted TLS roots and server-side session storage. The first-party endpoint handles both `launch-sdk-dialog` and `confirm-sdk-dialog` under the same authenticated session lock. A separate `launch-dialog` action issues a grant for an explicit standalone navigation.

Send the returned status and JSON to the requesting session with `Content-Type: application/json`, `Cache-Control: no-store`, and `Referrer-Policy: no-referrer`. Return an empty body on HTTP 204. Check the first-party Origin, accept only POST with a bounded JSON object, and keep the session cookie on the host origin. Before external logout, use the current server-owned cabinet lineage and CSRF guard to revoke. Preserve unresolved revocation separately from any session being destroyed so it can be reconciled on the backend.

```php
<?php
declare(strict_types=1);

function mb64(string $bytes): string
{
    return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
}

function mbAssertion(array $session, array $config, bool $dialog, array $sdkClaims = []): string
{
    $now = time();
    $claims = [
        'iss' => $config['issuer'],
        'aud' => $config[$dialog ? 'dialogAudience' : 'cabinetAudience'],
        'sub' => $session['subject'],
        'iat' => $now,
        'exp' => $now + 120,
    ];
    if ($sdkClaims !== []) {
        $claims += $sdkClaims + [
            'jti' => bin2hex(random_bytes(16)),
            'integrationId' => $config['integrationId'],
            'integrationRevision' => $config['revision'],
            'externalSessionId' => $session['externalSession'],
            'parentOrigin' => $config['parentOrigin'],
        ];
    } elseif (!$dialog) {
        $claims += [
            'jti' => bin2hex(random_bytes(16)),
            'purpose' => 'cabinet',
            'integration_generation' => $config['revision'],
            'external_session' => $session['externalSession'],
        ];
    }
    $unsigned = mb64(json_encode(['alg' => 'RS256', 'typ' => 'JWT', 'kid' => $config['kid']], JSON_THROW_ON_ERROR))
        . '.' . mb64(json_encode($claims, JSON_THROW_ON_ERROR));
    if (!@openssl_sign($unsigned, $signature, $config['signingKey'], OPENSSL_ALGO_SHA256)) {
        throw new RuntimeException('Signing unavailable');
    }
    return $unsigned . '.' . mb64($signature);
}

function mbPost(array $config, string $path, array $body): array
{
    $origin = $config['apiOrigin'];
    if (!preg_match('~\Ahttps://(?:[a-z0-9-]+\.)*[a-z0-9-]+(?::[0-9]{1,5})?\z~D', $origin)) {
        throw new RuntimeException('Invalid configured API origin');
    }
    $context = stream_context_create([
        'http' => [
            'method' => 'POST',
            'timeout' => 5,
            'follow_location' => 0,
            'ignore_errors' => true,
            'header' => ['Content-Type: application/json', 'Authorization: Integration ' . $config['credential']],
            'content' => json_encode($body, JSON_THROW_ON_ERROR),
        ],
        'ssl' => ['verify_peer' => true, 'verify_peer_name' => true],
    ]);
    $stream = @fopen($origin . $path, 'rb', false, $context);
    if ($stream === false) {
        throw new RuntimeException('Upstream outcome unknown');
    }
    try {
        $headers = stream_get_meta_data($stream)['wrapper_data'];
        $raw = stream_get_contents($stream, 8193);
        if ($raw === false || strlen($raw) > 8192 || !feof($stream)
            || stream_get_meta_data($stream)['timed_out']
            || !preg_match('~^HTTP/[0-9.]+ ([0-9]{3})(?: |$)~', $headers[0] ?? '', $match)) {
            throw new RuntimeException('Upstream outcome unknown');
        }
        $status = (int) $match[1];
        if ($status === 204 && $raw !== '') {
            throw new RuntimeException('Unexpected confirmation body');
        }
        return [$status, in_array($status, [200, 201], true)
            ? json_decode($raw, true, 8, JSON_THROW_ON_ERROR) : null];
    } finally {
        fclose($stream);
    }
}

function mbBootstrap(mixed $body, string $purpose, string $parentOrigin): array
{
    if (!is_array($body) || count($body) !== 5
        || ($body['purpose'] ?? null) !== $purpose || ($body['parentOrigin'] ?? null) !== $parentOrigin
        || !is_string($body['reference'] ?? null)
        || !preg_match('/\A[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}\z/', $body['reference'])
        || !is_string($body['code'] ?? null) || !preg_match('/\A[A-Za-z0-9._-]{1,256}\z/', $body['code'])
        || !is_string($body['expiresAt'] ?? null)
        || !preg_match('/\A\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d+)?Z\z/', $body['expiresAt'])
        || strtotime($body['expiresAt']) <= time()) {
        throw new RuntimeException('Unexpected bootstrap');
    }
    return $body;
}

function mbSdkContext(array $session, array $config): array
{
    return [$session['subject'], $session['externalSession'], $config['integrationId'],
        $config['revision'], $config['parentOrigin']];
}

function mbSdkCorrelation(mixed $value): ?array
{
    if (!is_array($value) || count($value) !== 4 || ($value['schemaVersion'] ?? null) !== 1
        || !is_int($value['generation'] ?? null) || $value['generation'] < 1
        || $value['generation'] > 9007199254740991) {
        return null;
    }
    foreach (['instanceId', 'requestNonce'] as $name) {
        if (!is_string($value[$name] ?? null)
            || !preg_match('/\A[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}\z/', $value[$name])) {
            return null;
        }
    }
    return ['schemaVersion' => 1, 'instanceId' => $value['instanceId'],
        'generation' => $value['generation'], 'requestNonce' => $value['requestNonce']];
}

function mbSdkConfirm(array &$session, array $input, array $config): array
{
    $reference = $input['reference'] ?? null;
    $correlation = mbSdkCorrelation($input['correlation'] ?? null);
    if (count($input) !== 4 || !is_string($reference) || $correlation === null) {
        return [400, ['error' => 'invalid_intent']];
    }
    $grant = $session['messageBoxGrants'][$reference] ?? null;
    if ($grant === null || ($config['dialogAdmitted'] ?? false) !== true
        || $grant['context'] !== mbSdkContext($session, $config)
        || ($session['dialogs'][$grant['handle']] ?? null) !== $grant['subjectId']) {
        return [403, ['error' => 'denied']];
    }
    if (isset($grant['correlation']) && $grant['correlation'] !== $correlation) {
        return [409, ['error' => 'binding_conflict']];
    }

    $marker = ['confirm' => $reference];
    $pending = $session['messageBoxPending']['dialog'] ?? null;
    if ($pending !== null && $pending !== $marker) {
        return [503, ['error' => 'outcome_unknown']];
    }
    try {
        if (!isset($grant['assertion'])) {
            $grant['correlation'] = $correlation;
            $grant['assertion'] = mbAssertion($session, $config, true, [
                'purpose' => 'dialog_sdk_confirm_v1', 'reference' => $reference,
                'correlation' => $correlation,
            ]);
            $session['messageBoxGrants'][$reference] = $grant;
        }
        $session['messageBoxPending']['dialog'] = $marker;
        [$status] = mbPost($config, '/api/v1/dialog-embed/sdk-confirm',
            ['assertion' => $grant['assertion'], 'code' => $grant['code']]);
        if ($status === 204) {
            unset($session['messageBoxPending']['dialog']);
            return [204, null];
        }
        if ($pending === null && in_array($status, [400, 401, 403, 404, 410], true)) {
            unset($session['messageBoxPending']['dialog']);
        }
        if ($status === 409) {
            return [409, ['error' => 'binding_conflict']];
        }
        if (in_array($status, [400, 401, 403, 404, 410], true)) {
            return [403, ['error' => 'denied']];
        }
    } catch (Throwable) {
        // Keep the exact signed request available for explicit reconciliation until expiry.
    }
    return [503, ['error' => 'outcome_unknown']];
}

function mbAction(array &$session, array $input, array $config): array
{
    if (!is_string($session['subject'] ?? null) || $session['subject'] === ''
        || !is_string($session['externalSession'] ?? null) || $session['externalSession'] === '') {
        return [401, ['error' => 'sign_in_required']];
    }
    $csrf = $input['csrf'] ?? null;
    if (!is_string($csrf) || $csrf === '' || !is_string($session['csrf'] ?? null) || !hash_equals($session['csrf'], $csrf)) {
        return [403, ['error' => 'denied']];
    }
    $action = $input['action'] ?? null;
    $session['messageBoxGrants'] = array_filter($session['messageBoxGrants'] ?? [],
        static fn (array $grant): bool => $grant['until'] > time());
    if ($action === 'confirm-sdk-dialog') {
        return mbSdkConfirm($session, $input, $config);
    }
    $sdk = $action === 'launch-sdk-dialog';
    $dialog = $sdk || $action === 'launch-dialog';
    $revoke = $action === 'revoke-cabinet';
    $keys = array_keys($input);
    sort($keys);
    if (!in_array($action, ['launch-cabinet', 'launch-dialog', 'launch-sdk-dialog', 'revoke-cabinet'], true)
        || $keys !== ($dialog ? ['action', 'csrf', 'dialog'] : ['action', 'csrf'])) {
        return [400, ['error' => 'invalid_intent']];
    }

    $purpose = $dialog ? 'dialog' : 'cabinet';
    $path = match ($action) {
        'launch-cabinet' => '/api/v1/cabinet-sso/launch',
        'launch-sdk-dialog' => '/api/v1/dialog-embed/sdk-launch',
        'launch-dialog' => '/api/v1/dialog-embed/launch',
        'revoke-cabinet' => '/api/v1/cabinet-sso/revoke',
    };
    $body = ['parentOrigin' => $config['parentOrigin']];
    if ($dialog) {
        $handle = $input['dialog'];
        $subjectId = is_string($handle) ? ($session['dialogs'][$handle] ?? null) : null;
        if (!is_string($subjectId)) {
            return [403, ['error' => 'denied']];
        }
        $body['subjectId'] = $subjectId;
    } elseif (!$revoke && ($session['cabinetAllowed'] ?? false) !== true) {
        return [403, ['error' => 'denied']];
    }
    if (!$revoke && ($config[$dialog ? 'dialogAdmitted' : 'cabinetAdmitted'] ?? false) !== true) {
        return [503, ['error' => 'profile_unavailable']];
    }
    $pending = $session['messageBoxPending'][$purpose] ?? null;
    if ($pending !== null && (!$revoke || $pending === 'revoke-cabinet')) {
        return [409, ['error' => 'outcome_unknown']];
    }

    try {
        $claims = $sdk ? ['purpose' => 'dialog_sdk_launch_v1', 'subjectId' => $subjectId] : [];
        $body['assertion'] = mbAssertion($session, $config, $dialog, $claims);
        $session['messageBoxPending'][$purpose] = $action;
        [$status, $result] = mbPost($config, $path, $body);
        if ($revoke && $status === 200 && $result === ['state' => 'revoked']) {
            unset($session['messageBoxPending'][$purpose]);
            $session['cabinetAllowed'] = false;
            return [200, $result];
        }
        if (!$revoke && $status === 201) {
            $launch = mbBootstrap($result, $purpose, $config['parentOrigin']);
            if ($sdk) {
                $session['messageBoxGrants'][$launch['reference']] = [
                    'code' => $launch['code'], 'until' => strtotime($launch['expiresAt']),
                    'handle' => $handle, 'subjectId' => $subjectId,
                    'context' => mbSdkContext($session, $config),
                ];
            }
            unset($session['messageBoxPending'][$purpose]);
            return [201, $launch];
        }
        if (!$revoke && in_array($status, [400, 401, 403, 404, 410], true)) {
            unset($session['messageBoxPending'][$purpose]);
            return [403, ['error' => 'denied']];
        }
    } catch (Throwable) {
        // Send the same safe response as an unconfirmed upstream operation.
    }
    return [503, ['error' => 'outcome_unknown']];
}
```

Keep the pending marker server-side for an unconfirmed submission. An uncertain confirmation blocks further dialog issuance until the same signed binding is acknowledged or the backend reconciles withdrawal or hard expiry. If that uncertainty first appears in the browser, close the view and have the host record it before another launch. A production host that needs recovery across process loss must persist a durable attempt/lineage fence before forwarding the request. In particular, when an exchange response is lost, the parent should close its view and the backend should reconcile the issued authority before permitting another launch. An abort or timeout does not establish whether the request committed. Confirm cabinet revoke through the owning backend or keep that lineage closed pending confirmation. For a dialog, keep access closed until the owner confirms an applicable scoped withdrawal or the full possible code/bearer lifetime has elapsed. A deliberate admin mapping disable affects the entire mapping and requires the administrator's authorization. Retain the same opaque external-session lineage for cabinet recovery, and reauthenticate before authorizing a new lineage. Never replay the exchange to recover a missing bearer.

The V3 transport also keeps dialog bearers in frame memory, aborts outstanding work on scope loss, and fetches private media as authenticated Blobs. Those behaviors belong to the frame and resource owners. This reference exercises scoped dialog snapshots and leaves private media, calls and WebSockets to their owning profiles and acceptance.

The sample preserves the V3 PHP server-session, permitted-dialog and CSRF pattern. V4 uses the owning v1 DTO and separate cabinet/dialog issuance. Local verification exercises the cabinet HTTP path and scoped dialog exchange on synthetic authority. For an SDK mount the host confirms the saved grant before allowing the frame to exchange. Use an encrypted, expiring server-side store for grant material and pending operations that must survive a host restart. Keep full-cabinet launch closed to external UI until the owning frame is admitted. A separately authorized first-party MessageBox login remains available through its own entry point. [Browser reference](browser-reference.md)
