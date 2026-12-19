package main

import (
	"bytes"
	"context"
	"encoding/hex"
	"encoding/json"
	"io"
	"net/http"
	"regexp"
	"strings"
	"time"

	"github.com/polymorfa/hypermeow/store/sqlstore"
	"github.com/polymorfa/hypermeow/types"
)

var lookupPhone = regexp.MustCompile(`^\+?[1-9][0-9]{6,14}$`)
var lookupLID = regexp.MustCompile(`^[0-9]{1,22}$`)

func (s *service) resolveCurrent(w http.ResponseWriter, r *http.Request, a *account, id string) bool {
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 4096))
	var fields map[string]string
	if err != nil || json.Unmarshal(raw, &fields) != nil || fields == nil {
		reject(w, 422, "invalid_address")
		return true
	}
	operation, current := fields["operation"]
	if !current {
		r.Body = io.NopCloser(bytes.NewReader(raw))
		return false
	}
	address := fields["address"]
	expected := fields["runtime_epoch"]
	_, epochErr := hex.DecodeString(expected)
	validObserve := operation == "observe" && len(fields) == 2
	validLookup := operation == "lookup" && len(fields) == 4 &&
		lookupPhone.MatchString(address) && len(expected) == 64 && epochErr == nil
	if fields["address_kind"] != "phone" || (!validObserve && !validLookup) {
		reject(w, 422, "invalid_address")
		return true
	}

	a.mu.Lock()
	sdk, ok := a.sdk.(*realSDK)
	var session communitySession
	var mappings *sqlstore.CachedLIDMap
	if ok {
		sdk.mu.Lock()
		session = sdk.communitySessionLocked(a, id)
		if sdk.store != nil {
			mappings = sdk.store.LIDMap
		}
		sdk.mu.Unlock()
	}
	a.mu.Unlock()
	if session.epoch == "" || mappings == nil {
		reject(w, 503, "resolve_unavailable")
		return true
	}
	result := obj{"native_account_id": id, "address_kind": "phone", "runtime_epoch": session.epoch}
	if validObserve {
		result["status"] = "ready"
		reply(w, 200, result)
		return true
	}

	result["address"], result["runtime_epoch"] = address, expected
	if expected != session.epoch {
		result["status"] = "stale"
		reply(w, 200, result)
		return true
	}

	ctx, cancel := context.WithTimeout(r.Context(), 2*time.Second)
	defer cancel()
	status, identity := session.lookupPhone(ctx, mappings, strings.TrimPrefix(address, "+"))
	switch {
	case !sdk.sameCommunitySession(a, session):
		result["status"] = "stale"
	case status == "" || ctx.Err() != nil:
		reject(w, 503, "resolve_unavailable")
		return true
	default:
		result["status"] = status
		if identity != nil {
			result["identity"] = identity
		}
	}
	reply(w, 200, result)
	return true
}

func (s communitySession) lookupPhone(ctx context.Context, mappings *sqlstore.CachedLIDMap, phone string) (string, obj) {
	client := s.source.client
	expected := types.NewJID(phone, types.DefaultUserServer)
	rows, err := client.IsOnWhatsApp(ctx, []string{"+" + phone})
	if err != nil || len(rows) != 1 {
		return "", nil
	}
	row := rows[0]
	pn, peer := row.PhoneNumber, row.JID
	if (!pn.IsEmpty() && pn != expected) ||
		(row.Query != "" && strings.TrimPrefix(row.Query, "+") != phone) ||
		(pn.IsEmpty() && row.Query == "" && peer != expected) {
		return "", nil
	}
	if !row.IsIn {
		return "not_found", nil
	}
	if peer != expected && (peer.Server != types.HiddenUserServer || peer != peer.ToNonAD() || !lookupLID.MatchString(peer.User)) {
		return "", nil
	}

	// A LID is usable as a phone lookup result only with the same account's
	// reciprocal local mapping. A PN result may exist without a known LID.
	lid, err := mappings.GetLIDForPN(ctx, expected)
	if err != nil || (peer != expected && lid != peer) {
		return "", nil
	}
	identity := obj{"external_peer_id": peer.String()}
	if !lid.IsEmpty() {
		reverse, err := mappings.GetPNForLID(ctx, lid)
		if err != nil || reverse != expected || lid.Server != types.HiddenUserServer ||
			lid != lid.ToNonAD() || !lookupLID.MatchString(lid.User) {
			return "", nil
		}
		identity["pn_for_lid"], identity["lid_for_pn"] = reverse.String(), lid.String()
	}
	return "found", identity
}
