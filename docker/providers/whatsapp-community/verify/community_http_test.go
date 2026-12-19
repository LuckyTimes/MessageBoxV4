package main

import (
	"bytes"
	"encoding/json"
	whatsmeow "github.com/polymorfa/hypermeow"
	"github.com/polymorfa/hypermeow/types"
	"github.com/polymorfa/hypermeow/types/events"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"testing"
	"time"
)

type communityRig struct {
	service *service
	account *account
	sdk     *realSDK
	wire    *communityWire
	http    *http.Client
	token   string
}

const fixtureAccount = "00000000-0000-4000-8000-000000000131"
const outsideAccount = "00000000-0000-4000-8000-000000000132"

func newCommunityRig(t *testing.T) *communityRig {
	t.Helper()
	r := &communityRig{wire: &communityWire{}, token: strings.Repeat("a", 32)}
	s := &service{root: t.TempDir(), accounts: map[string]*account{},
		bindings: []binding{{Token: r.token, Company: "synthetic-A", Connector: "whatsapp", Accounts: []string{fixtureAccount}},
			{Token: strings.Repeat("b", 32), Company: "synthetic-B", Connector: "whatsapp", Accounts: []string{outsideAccount}}}}
	s.factory = func(dir, id string, a *account) (SDK, error) {
		raw, err := newSDK(dir, id, a)
		if err != nil {
			return nil, err
		}
		sdk := raw.(*realSDK)
		device := sdk.client.Store
		pn := types.NewJID("991131", types.DefaultUserServer)
		device.ID = &pn
		device.LID = types.NewJID("881131", types.HiddenUserServer)
		wire := r.wire
		if id != fixtureAccount {
			wire = &communityWire{}
		}
		shadow := whatsmeow.NewShadowClient(device, wire, nil)
		wire.client = shadow
		active := syntheticConnection{providerConnection{shadow}}
		sdk.client, sdk.active = shadow, active
		shadow.AddEventHandler(func(raw any) { sdk.authEvent(active, raw, func(obj) {}) })
		if id == fixtureAccount {
			r.sdk, r.account = sdk, a
		}
		return sdk, nil
	}
	if err := s.initRegistry(); err != nil {
		t.Fatal(err)
	}
	if _, err := s.get(fixtureAccount); err != nil {
		t.Fatal(err)
	}
	dir, err := os.MkdirTemp("", "wa-socket-")
	if err != nil {
		t.Fatal(err)
	}
	t.Setenv("CONNECTOR_SOCKET_PATH", filepath.Join(dir, "provider.sock"))
	listener, err := connectorListener()
	if err != nil {
		t.Fatal(err)
	}
	server := &http.Server{Handler: s}
	stopped := make(chan error, 1)
	go func() { stopped <- server.Serve(listener) }()
	r.http = connectorHealthClient()
	r.http.Timeout = 8 * time.Second
	r.service = s
	t.Cleanup(func() {
		r.http.CloseIdleConnections()
		server.Close()
		<-stopped
		for _, account := range s.accounts {
			account.sdk.(*realSDK).store.Close()
			account.db.Close()
		}
		s.registry.Close()
		os.RemoveAll(dir)
	})
	return r
}

func (r *communityRig) read(t *testing.T, id, token, route string, body any) (int, obj) {
	t.Helper()
	method := "GET"
	var contents io.Reader
	if body != nil {
		method = "POST"
		b, err := json.Marshal(body)
		if err != nil {
			t.Fatal(err)
		}
		contents = bytes.NewReader(b)
	}
	req, err := http.NewRequest(method, "http://unix/v1/accounts/"+id+"/"+route, contents)
	if err != nil {
		t.Fatal(err)
	}
	req.Header.Set("Authorization", "Bearer "+token)
	req.Header.Set("Content-Type", "application/json")
	resp, err := r.http.Do(req)
	if err != nil {
		t.Fatal(err)
	}
	defer resp.Body.Close()
	var out obj
	if err = json.NewDecoder(resp.Body).Decode(&out); err != nil {
		t.Fatal(err)
	}
	return resp.StatusCode, out
}

func (r *communityRig) post(t *testing.T, body obj, want int) obj {
	t.Helper()
	code, out := r.read(t, fixtureAccount, r.token, "conversation-hierarchy", body)
	if code != want {
		t.Fatalf("expected %d, got %d: %v", want, code, out)
	}
	if code != 200 && (out["tree"] != nil || out["generation"] != nil || out["evidence"] != nil) {
		t.Fatalf("proof on error: %v", out)
	}
	return out
}

func (r *communityRig) epoch(t *testing.T) string {
	t.Helper()
	out := r.post(t, obj{"operation": "epoch"}, 200)
	if len(out) != 3 || out["account_id"] != fixtureAccount {
		t.Fatal(out)
	}
	epoch := out["runtime_epoch"].(string)
	if len(epoch) != 64 {
		t.Fatal(out)
	}
	return epoch
}

func (r *communityRig) nextWindow() {
	r.account.mu.Lock()
	r.account.hierarchyNext = time.Time{}
	r.account.mu.Unlock()
}

func treeRequest(epoch string) obj {
	return obj{"operation": "tree", "external_conversation_id": "100@g.us", "runtime_epoch": epoch}
}
func pairRequest(epoch string) obj {
	return obj{"operation": "joined_pair", "external_conversation_id": "100@g.us", "child_external_id": "101@g.us", "runtime_epoch": epoch}
}
func (r *communityRig) groupChanged() {
	r.wire.client.DangerousInternals().DispatchEvent(&events.GroupInfo{})
}
