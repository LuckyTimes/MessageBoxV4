package main

import (
	"encoding/json"
	"strings"
	"testing"
	"time"
)

func checkedTree(t *testing.T, out obj, count int) (obj, []any, float64) {
	t.Helper()
	tree := out["tree"].(map[string]any)
	root := tree["root"].(map[string]any)
	rootMember := root["membership"].(map[string]any)
	children := tree["children"].([]any)
	if len(out) != 6 || out["schema_version"] != float64(1) || out["account_id"] != fixtureAccount || out["generation"].(float64) < 1 ||
		len(tree) != 5 || tree["status"] != "complete" || tree["listing"] != "exhausted" || tree["listedCount"] != float64(count) || len(children) != count ||
		root["id"] != "100@g.us" || root["kind"] != "community" || rootMember["id"] != root["id"] || rootMember["state"] != "joined" || rootMember["evidence"] != "exact_account_self" {
		t.Fatalf("invalid proof: %v", out)
	}
	for _, row := range children {
		child := row.(map[string]any)
		m := child["membership"].(map[string]any)
		if len(child) != 5 || child["kind"] != "group" || child["parentId"] != root["id"] || child["id"] != m["id"] || m["evidence"] != "exact_account_self" {
			t.Fatal(child)
		}
	}
	raw, _ := json.Marshal(out)
	for _, s := range []string{"991131", "881131", "participant", "@lid", "@s.whatsapp.net"} {
		if strings.Contains(string(raw), s) {
			t.Fatalf("unexpected member data %q", s)
		}
	}
	return tree, children, out["generation"].(float64)
}

func TestCommunityWireLifecycle(t *testing.T) {
	r := newCommunityRig(t)
	code, caps := r.read(t, fixtureAccount, r.token, "capabilities", nil)
	if code != 200 || caps["group_hierarchy"] != true || caps["qr_auth"] != true {
		t.Fatal(code, caps)
	}
	epoch := r.epoch(t)
	request := treeRequest(epoch)
	first := r.post(t, request, 200)
	_, children, v1 := checkedTree(t, first, 1)
	if r.wire.count.Load() != 6 || children[0].(map[string]any)["membership"].(map[string]any)["state"] != "joined" {
		t.Fatal(first, r.wire.count.Load())
	}
	t.Logf("initial private tree %s", mustJSON(first))
	r.post(t, request, 429)
	r.nextWindow()
	pair := r.post(t, pairRequest(epoch), 200)
	if len(pair) != 10 || pair["generation"] != v1 || pair["runtime_epoch"] != epoch || pair["root_membership"] != "joined" ||
		pair["child_membership"] != "joined" || pair["evidence"] != "exact_account_self" || pair["root_external_id"] != "100@g.us" || pair["child_external_id"] != "101@g.us" {
		t.Fatal(pair)
	}
	if _, err := time.Parse(time.RFC3339Nano, pair["observed_at"].(string)); err != nil {
		t.Fatal(err)
	}
	t.Logf("joined pair %s", mustJSON(pair))
	if r.epoch(t) != epoch {
		t.Fatal("stable source changed epoch")
	}
	r.nextWindow()
	r.wire.mode = "revoked"
	revoked := r.post(t, request, 200)
	_, children, v2 := checkedTree(t, revoked, 1)
	if v2 <= v1 || children[0].(map[string]any)["membership"].(map[string]any)["state"] != "not_joined" {
		t.Fatal(revoked)
	}
	t.Logf("child revocation %s", mustJSON(revoked))
	r.nextWindow()
	r.post(t, pairRequest(epoch), 403)
	r.wire.mode = "relinked"
	r.nextWindow()
	relinked := r.post(t, request, 200)
	_, children, v3 := checkedTree(t, relinked, 1)
	if v3 <= v2 || children[0].(map[string]any)["id"] != "102@g.us" {
		t.Fatal(relinked)
	}
	r.nextWindow()
	r.post(t, pairRequest(epoch), 403)
	r.wire.mode = "empty"
	r.nextWindow()
	_, _, v4 := checkedTree(t, r.post(t, request, 200), 0)
	if v4 <= v3 {
		t.Fatal(v4)
	}
	r.wire.mode = "root-revoked"
	r.nextWindow()
	r.post(t, request, 403)

	r.wire.mode = ""
	r.groupChanged()
	fresh := r.epoch(t)
	if fresh == epoch {
		t.Fatal("old epoch after provider notification")
	}
	r.post(t, request, 409)
	r.nextWindow()
	_, _, v5 := checkedTree(t, r.post(t, treeRequest(fresh), 200), 1)
	if v5 <= v4 {
		t.Fatal(v5)
	}
	r.nextWindow()
	legacy := r.post(t, obj{"external_conversation_id": "101@g.us"}, 200)
	if legacy["requested_access"] != "joined" || legacy["root_external_id"] != "100@g.us" || legacy["root_kind"] != "community" ||
		legacy["generation"] != v5 || legacy["children"].([]any)[0].(map[string]any)["access"] != "joined" {
		t.Fatal(legacy)
	}
}

func mustJSON(v any) string { b, _ := json.Marshal(v); return string(b) }

func TestCommunityWireFailClosed(t *testing.T) {
	r := newCommunityRig(t)
	epoch := r.epoch(t)
	for _, mode := range []string{"partial", "cursor", "bytes", "duplicate", "oversized", "unknown", "root-unknown", "pending", "wrong-parent", "missing-parent", "not-found", "ordinary", "foreign-issuer", "moving", "mid-revoke", "short-roster", "partial-group", "conflicting-self"} {
		t.Run(mode, func(t *testing.T) {
			r.wire.mode = mode
			r.wire.listings.Store(0)
			r.nextWindow()
			r.post(t, treeRequest(epoch), 503)
		})
	}
	r.wire.mode = "limit"
	r.nextWindow()
	_, _, _ = checkedTree(t, r.post(t, treeRequest(epoch), 200), hierarchyChildLimit)
}

func TestCommunityWireAdmission(t *testing.T) {
	r := newCommunityRig(t)
	epoch := r.epoch(t)
	for _, c := range []struct {
		id, token string
		want      int
	}{{outsideAccount, r.token, 404}, {fixtureAccount, strings.Repeat("b", 32), 404}, {fixtureAccount, "invalid", 401}} {
		for _, route := range []string{"capabilities", "conversation-hierarchy"} {
			var body any
			if route == "conversation-hierarchy" {
				body = treeRequest(epoch)
			}
			code, out := r.read(t, c.id, c.token, route, body)
			if code != c.want || out["tree"] != nil || out["group_hierarchy"] != nil {
				t.Fatal(code, out)
			}
		}
	}
	code, foreign := r.read(t, outsideAccount, strings.Repeat("b", 32), "conversation-hierarchy", obj{"operation": "epoch"})
	foreignEpoch, ok := foreign["runtime_epoch"].(string)
	if code != 200 || !ok || foreign["account_id"] != outsideAccount || foreignEpoch == epoch {
		t.Fatal(code, foreign)
	}
	r.post(t, treeRequest(foreignEpoch), 409)
	for _, body := range []obj{{"operation": "epoch", "account_id": outsideAccount}, {"operation": "tree", "external_conversation_id": "100@g.us"}, {"operation": "joined_pair", "runtime_epoch": epoch, "external_conversation_id": "100@g.us", "child_external_id": "100@g.us"}} {
		r.post(t, body, 422)
	}
	// A gateway without the published source cannot advertise its capability.
	old := r.account.sdk
	r.account.sdk = &fakeSDK{}
	code, caps := r.read(t, fixtureAccount, r.token, "capabilities", nil)
	if code != 200 || caps["group_hierarchy"] != nil {
		t.Fatal(code, caps)
	}
	r.post(t, obj{"operation": "epoch"}, 503)
	r.account.sdk = old
	if r.wire.count.Load() != 0 {
		t.Fatal("unauthorized group IQ")
	}
}
