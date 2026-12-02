# Server reference for MessageBox HTTP v1

The integrating backend authenticates its own user and chooses the integration from that server-side session. A tenant administrator configures an enabled integration, the exact parent HTTPS origin, issuer, separate cabinet and dialog audiences, pinned RSA public key and key ID, and logout mode. The administrator also explicitly maps the opaque external subject to an existing active local user in that tenant. The same subject string may have a different mapping in another tenant. MessageBox checks the active mapping, membership, role and current resource permissions on the owning side. [D02 role and scope](../../memory/decisions/0067-messagebox-role-scope.md) · [D03 SSO protocol](../../memory/decisions/0067-messagebox-sso-protocol.md)

The PHP example uses the host application's existing authenticated session and CSRF token. Resolve its server-owned mapping and list of permitted dialogs on each request using current host policy. The browser sends only an action, a CSRF token and, for dialog launch, a handle from that list. The host resolves the handle to the MessageBox subject UUID. It supplies the integration credential, signing key and exact origins from server configuration. Keep the integration credential, signing key and assertion on the backend. Exclude launch response bodies and codes from logs, persistent browser storage and diagnostic messages. Set the PHP session cookie Secure, HttpOnly and SameSite with the host's session policy, and regenerate the session ID at login.

| Operation | Owning v1 transport |
| --- | --- |
| Cabinet launch | Backend `POST /api/v1/cabinet-sso/launch`, `Authorization: Integration <service-credential>`, JSON `{assertion, parentOrigin}`. HTTP 201 returns cabinet bootstrap. |
| Dialog launch | Backend `POST /api/v1/dialog-embed/launch`, same authorization scheme, JSON `{assertion, parentOrigin, subjectId}`. HTTP 201 returns dialog bootstrap. |
| Cabinet or dialog exchange | The admitted frame posts `{reference, code}` to its own `/api/v1/cabinet-sso/exchange` or `/api/v1/dialog-embed/exchange`. The browser supplies the MessageBox Origin on the same-origin POST. HTTP 200 returns a purpose-bound bearer to the frame. Use `credentials: 'omit'`, retain authority in memory and clear launch material before exchange. |
| Cabinet backchannel revoke | Backend `POST /api/v1/cabinet-sso/revoke` with Integration authorization and `{assertion, parentOrigin}` using the same server-owned external-session lineage and a fresh signed cabinet assertion. Accept confirmation only on HTTP 200 with `{state: 'revoked'}`. |
| Dialog access withdrawal | The loaded frame closes locally. The tenant administrator can disable the mapping through the owning integration settings, with the current revision. This withdraws access for that mapping, including other affected sessions. The dialog controller exposes no per-dialog public revoke operation. |

Both launch DTOs contain only `reference`, `code`, `expiresAt`, `purpose` and `parentOrigin`. The cabinet assertion adds `jti`, `purpose`, `integration_generation` and `external_session` to the RS256 issuer, audience, subject and time claims. The dialog assertion uses its own audience and legacy claim shape. MessageBox limits assertion lifetime to 300 seconds. Codes expire at the earlier of issuance plus 60 seconds and assertion expiry. After exchange the cabinet bearer is capped at 300 seconds, and the dialog bearer at 900 seconds, in each case further capped by assertion expiry. Use returned deadlines. Exchange consumes a code once. Preserve separate cabinet and dialog transport scopes, including `X-MessageBox-Scope-Revision` where the dialog contract requires the current revision. Standalone password login stays in its first-party cookie and CSRF flow.

## PHP example

Use PHP with OpenSSL and HTTPS streams. Wire this function into your first-party POST endpoint with `session_start()` and a server-owned configuration. Pass `$_SESSION` by reference under the host's session lock, the decoded JSON object (or a rejected request for malformed input), and the configuration selected from the authenticated session. The signed-in session supplies `subject`, `externalSession`, `csrf`, `cabinetAllowed`, and `dialogs` (handle to UUID). Initialize the CSRF token server-side with random bytes and give it to the first-party form or script. Keep the integration configuration and the boolean admission decisions exclusively on the backend. Set `cabinetAdmitted` and `dialogAdmitted` only for the corresponding approved renderer and browser profile.

Send the returned status and JSON to the requesting session with `Content-Type: application/json`, `Cache-Control: no-store`, and `Referrer-Policy: no-referrer`. Reject methods other than POST. Before external logout, use the current server-owned cabinet lineage and CSRF guard to revoke. Preserve unresolved revocation separately from any session being destroyed so it can be reconciled on the backend.

```php
<?php
declare(strict_types=1);

function mb64(string $bytes): string
{
    return rtrim(strtr(base64_encode($bytes), '+/', '-_'), '=');
}

function mbAssertion(array $session, array $config, bool $dialog): string
{
    $now = time();
    $claims = [
        'iss' => $config['issuer'],
        'aud' => $config[$dialog ? 'dialogAudience' : 'cabinetAudience'],
        'sub' => $session['subject'],
        'iat' => $now,
        'exp' => $now + 120,
    ];
    if (!$dialog) {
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

function mbAction(array &$session, array $input, array $config): array
{
    if (!is_string($session['subject'] ?? null) || $session['subject'] === ''
        || !is_string($session['externalSession'] ?? null) || $session['externalSession'] === '') {
        return [401, ['error' => 'sign_in_required']];
    }
    $csrf = $input['csrf'] ?? null;
    if (!is_string($csrf) || !is_string($session['csrf'] ?? null) || !hash_equals($session['csrf'], $csrf)) {
        return [403, ['error' => 'denied']];
    }
    $action = $input['action'] ?? null;
    $dialog = $action === 'launch-dialog';
    $revoke = $action === 'revoke-cabinet';
    $keys = array_keys($input);
    sort($keys);
    if (!in_array($action, ['launch-cabinet', 'launch-dialog', 'revoke-cabinet'], true)
        || $keys !== ($dialog ? ['action', 'csrf', 'dialog'] : ['action', 'csrf'])) {
        return [400, ['error' => 'invalid_intent']];
    }

    $purpose = $dialog ? 'dialog' : 'cabinet';
    $path = match ($action) {
        'launch-cabinet' => '/api/v1/cabinet-sso/launch',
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
        $body['assertion'] = mbAssertion($session, $config, $dialog);
        $session['messageBoxPending'][$purpose] = $action;
        [$status, $result] = mbPost($config, $path, $body);
        if ($revoke && $status === 200 && $result === ['state' => 'revoked']) {
            unset($session['messageBoxPending'][$purpose]);
            $session['cabinetAllowed'] = false;
            return [200, $result];
        }
        if (!$revoke && $status === 201) {
            $launch = mbBootstrap($result, $purpose, $config['parentOrigin']);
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

Keep the pending marker server-side for an unconfirmed submission. A production host that needs recovery across process loss must persist a durable attempt/lineage fence before forwarding the request. In particular, when an exchange response is lost, the parent should close its view and the backend should reconcile the issued authority before permitting another launch. An abort or timeout does not establish whether the request committed. Confirm cabinet revoke through the owning backend or keep that lineage closed pending confirmation. For a dialog, keep access closed until the owner confirms an applicable scoped withdrawal or the full possible code/bearer lifetime has elapsed. A deliberate admin mapping disable affects the entire mapping and requires the administrator's authorization. Retain the same opaque external-session lineage for cabinet recovery, and reauthenticate before authorizing a new lineage. Never replay the exchange to recover a missing bearer.

The V3 transport also keeps dialog bearers in frame memory, aborts outstanding work on scope loss, and fetches private media as authenticated Blobs. Those behaviors belong to the frame and resource owners. This reference exercises scoped dialog snapshots and leaves private media, calls and WebSockets to their owning profiles and acceptance.

The sample preserves the V3 PHP server-session, permitted-dialog and CSRF pattern. V4 uses the owning v1 DTO and separate cabinet/dialog issuance. Local verification exercises the cabinet HTTP path and scoped dialog exchange on synthetic authority. For the SDK mount, approved renderer correlation and lifecycle are additional prerequisites. Keep full-cabinet launch closed to external UI until the owning frame is admitted. A separately authorized first-party MessageBox login remains available through its own entry point. [Browser reference](browser-reference.md)
