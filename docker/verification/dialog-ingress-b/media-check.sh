# Use the owning Calls fixture to seed an admitted call and supply only its private native peer.
# The HTTPS gateway and its fixed upstream destination are identical in both phases.
fixture_src=apps/api/test/fixtures/call-media-ingress.mjs
sha256sum "$fixture_src" apps/api/test/fixtures/call-media-native-fixture.mjs > "$run/checks/media-inputs.sha256"
python3 - "$fixture_src" <<'PY'
from pathlib import Path
import sys
source = Path(sys.argv[1])
s, marker, _ = source.read_text().partition('async function httpControls(')
assert marker
for old, new in [
    ('https://calls.example.invalid', 'https://cabinet109.test:8443'),
    ("url.host === '127.0.0.1:15433'", "url.host === 'dialog-db:15433'"),
    ("await app.listen(0, '127.0.0.1');", "await app.listen(process.argv[2] === 'wire' ? 18081 : 0, '0.0.0.0');"),
]:
    assert s.count(old) == 1
    s = s.replace(old, new)
s += """
export async function mediaFixture() {
  await admin.connect();
  assert.equal((await admin.query('select current_database() as name')).rows[0].name, database);
  native = await openNativeFixture(origin);
  const app = await start(TestRoot);
  connections = app.get(ConnectionFacade);
  bindControlProvider(app);
  const encoded = await new PasswordCodecAdapter().hash('gateway-synthetic-only');
  const actor = await seedCall(app, await seedIdentity(encoded));
  return { actor, persisted: () => persisted(actor), errors: native.errors,
    async close() { await app.close(); await native.close(); await admin.end(); } };
}
"""
source.with_name('local-gateway-media.mjs').write_text(s)
PY
db_admin=postgres://mb4_fixture_admin:mb4_fixture_admin_only@dialog-db:15433/mb4_synthetic_verify
db_runtime=postgres://mb4_runtime:mb4_fixture_runtime_only@dialog-db:15433/mb4_synthetic_verify
compose run --rm --no-deps -e NODE_ENV=test -e DATABASE_BOOTSTRAP_URL="$db_admin" -e DATABASE_URL="$db_runtime" \
  -e LOCAL_AUTH_PUBLIC_ORIGIN=https://cabinet109.test:8443 -e NODE_EXTRA_CA_CERTS=/tls/fixture.crt \
  verify node "$runner/media-probe.mjs" stock >> "$run/runtime.log" 2>&1 ||
  fail 'stock D05 refusal failed, see checks/media-stock.json'
compose stop dialog-gateway cabinet-current cabinet-api >> "$run/runtime.log" 2>&1
jq --arg admin "$db_admin" --arg runtime "$db_runtime" --arg runner "$runner" '
  .services.verify as $probe | .services["cabinet-api"] |=
    (.volumes=$probe.volumes | .working_dir="/workspace" |
     .environment += {DATABASE_BOOTSTRAP_URL:$admin,DATABASE_URL:$runtime,NODE_EXTRA_CA_CERTS:"/tls/fixture.crt"} |
     .command=["node", ($runner + "/media-probe.mjs"), "wire"])
' "$model" > "$model.next"
mv -- "$model.next" "$model"
compose up --detach --wait --wait-timeout 60 --pull never --no-build dialog-gateway >> "$run/runtime.log" 2>&1
id=$(compose ps -q cabinet-api)
test -n "$id" || fail 'missing synthetic Calls process'
touch "$run/checks/media-gateway-ready"
attempt=0
while test ! -s "$run/checks/media-wire.json"; do
  test "$attempt" -lt 35 || fail 'D05 gateway exchange exceeded deadline'
  sleep 1
  attempt=$((attempt + 1))
done
jq -e '.status=="PASS" and .pcmBytes==1920 and .replay==404' "$run/checks/media-wire.json" > /dev/null ||
  fail 'D05 gateway exchange failed, see checks/media-wire.json'
# Release the gateway's persistent HTTP connections before closing its temporary upstream.
compose stop dialog-gateway cabinet-current >> "$run/runtime.log" 2>&1
code=$(timeout 30 docker wait "$id") || fail 'synthetic Calls did not close after gateway shutdown'
test "$code" = 0 && test -s "$run/checks/media-wire-closed.log" || fail 'synthetic Calls teardown failed'
rm -- apps/api/test/fixtures/local-gateway-media.mjs
