package main

import (
	"bytes"
	"context"
	"crypto/rand"
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"time"

	"github.com/polymorfa/hypermeow/types"
	"github.com/polymorfa/hypermeow/types/events"
)

type communityRequest struct{ operation, peer, child, epoch string }

func parseCommunity(raw []byte) (communityRequest, bool) {
	var req communityRequest
	dec := json.NewDecoder(bytes.NewReader(raw))
	first, _ := dec.Token()
	if first != json.Delim('{') {
		return req, false
	}
	fields := map[string]string{}
	for dec.More() {
		key, err := dec.Token()
		name, ok := key.(string)
		var value string
		if err != nil || !ok || fields[name] != "" || dec.Decode(&value) != nil || value == "" {
			return req, false
		}
		fields[name] = value
	}
	end, err := dec.Token()
	if err != nil || end != json.Delim('}') {
		return req, false
	}
	if _, err := dec.Token(); err != io.EOF {
		return req, false
	}
	req = communityRequest{fields["operation"], fields["external_conversation_id"], fields["child_external_id"], fields["runtime_epoch"]}
	switch req.operation {
	case "":
		return req, len(fields) == 1 && communityID(req.peer)
	case "epoch":
		return req, len(fields) == 1
	case "tree", "joined_pair":
		_, err := hex.DecodeString(req.epoch)
		if len(req.epoch) != 64 || err != nil || !communityID(req.peer) {
			return req, false
		}
		if req.operation == "tree" {
			return req, len(fields) == 3
		}
		return req, len(fields) == 4 && (communityID(req.child) || channelID(req.child)) && req.child != req.peer
	default:
		return req, false
	}
}

type communityState struct {
	channels    *communityChannelLinks
	instance    string
	change      uint64
	fingerprint [32]byte
	revision    int64
}

// Called by the pinned SDK event handler before the ordinary auth/event path.
func (s *realSDK) communityEvent(c authConnection, raw any) {
	switch ev := raw.(type) {
	case *events.HistorySync:
		s.communityHistory(c, ev)
	case *events.NewsletterJoin, *events.NewsletterLeave, *events.GroupInfo, *events.JoinedGroup, *events.Connected, *events.Disconnected, *events.LoggedOut, *events.StreamReplaced:
		s.mu.Lock()
		if s.active == c {
			s.community.change++
		}
		s.mu.Unlock()
	}
}

type communitySession struct {
	source communitySource
	epoch  string
}

// Caller holds account.mu then realSDK.mu. Each constructed SDK has its own
// nonce, including a replacement mounting the same account SQLite volume.
func (s *realSDK) communitySessionLocked(a *account, id string) communitySession {
	if s.a != a || a.sdk != s || s.id != id || s.client == nil || s.client.Store == nil || s.active == nil ||
		s.terminal != "" || !s.active.IsConnected() || !s.active.IsLoggedIn() {
		return communitySession{}
	}
	pn, lid := s.client.Store.GetJID().ToNonAD(), s.client.Store.GetLID().ToNonAD()
	if (pn.User == "" || pn.Server != types.DefaultUserServer) && (lid.User == "" || lid.Server != types.HiddenUserServer) {
		return communitySession{}
	}
	if s.community.instance == "" {
		s.community.instance = rand.Text()
	}
	stamp := fmt.Sprintf("%s|%s|%s|%s|%d|%d|%d", s.community.instance, id, pn, lid, a.epoch, s.epoch, s.community.change)
	epoch := fmt.Sprintf("%x", sha256.Sum256([]byte(stamp)))
	source := communitySource{client: s.client, pn: pn, lid: lid}
	if links := s.community.channels; links != nil && links.epoch == epoch {
		source.channels = links
	}
	return communitySession{source, epoch}
}

func (s *service) communityHierarchy(w http.ResponseWriter, r *http.Request, a *account, id string) {
	raw, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 4096))
	req, valid := parseCommunity(raw)
	if err != nil || !valid {
		reject(w, 422, "invalid_group")
		return
	}
	sdk, ok := a.sdk.(*realSDK)
	if !ok {
		if req.operation == "" {
			r.Body = io.NopCloser(bytes.NewReader(raw))
			s.hierarchy(w, r, a)
		} else {
			reject(w, 503, "hierarchy_unavailable")
		}
		return
	}
	ctx, cancel := context.WithTimeout(r.Context(), 5*time.Second)
	defer cancel()
	a.mu.Lock()
	sdk.mu.Lock()
	session := sdk.communitySessionLocked(a, id)
	sdk.mu.Unlock()
	switch {
	case session.epoch == "":
		a.mu.Unlock()
		reject(w, 503, "hierarchy_unavailable")
		return
	case req.epoch != "" && req.epoch != session.epoch:
		a.mu.Unlock()
		reject(w, 409, "hierarchy_changed")
		return
	case req.operation == "epoch":
		a.mu.Unlock()
		reply(w, 200, epochReply(id, session.epoch))
		return
	case a.hierarchyBusy || time.Now().Before(a.hierarchyNext):
		a.mu.Unlock()
		reject(w, 429, "hierarchy_cooldown")
		return
	}
	a.hierarchyBusy = true
	a.hierarchyNext = time.Now().Add(5 * time.Second)
	a.mu.Unlock()
	defer func() { a.mu.Lock(); a.hierarchyBusy = false; a.mu.Unlock() }()
	tree, readErr := session.source.observe(ctx, req)
	status, result := sdk.finishCommunity(ctx, a, session, req, tree, readErr)
	reply(w, status, result)
}

func epochReply(id, epoch string) obj {
	return obj{"schema_version": 1, "account_id": id, "runtime_epoch": epoch}
}

func (s *realSDK) sameCommunitySession(a *account, session communitySession) bool {
	a.mu.Lock()
	defer a.mu.Unlock()
	s.mu.Lock()
	defer s.mu.Unlock()
	return s.communitySessionLocked(a, s.id) == session
}

func (s *realSDK) finishCommunity(ctx context.Context, a *account, session communitySession, req communityRequest, tree communityTree, readErr error) (int, any) {
	if !s.sameCommunitySession(a, session) {
		return 409, fail("hierarchy_changed")
	}
	if readErr != nil || ctx.Err() != nil {
		s.community.revision = 0
		if errors.Is(readErr, errNotMember) {
			return 403, fail("not_joined")
		}
		return 503, fail("hierarchy_unavailable")
	}
	revision, err := s.communityRevision(ctx, a, session.epoch, tree)
	if err != nil || ctx.Err() != nil {
		return 503, fail("storage_unavailable")
	}
	if !s.sameCommunitySession(a, session) {
		return 409, fail("hierarchy_changed")
	}
	now := time.Now().UTC().Format(time.RFC3339Nano)
	result := epochReply(s.id, session.epoch)
	result["generation"], result["observed_at"] = revision, now
	switch req.operation {
	case "tree":
		result["tree"] = tree
	case "joined_pair":
		for _, c := range tree.Children {
			if c.ID == req.child && c.Membership.State == "joined" {
				result["root_external_id"], result["child_external_id"] = tree.Root.ID, c.ID
				result["root_membership"], result["child_membership"], result["evidence"] = "joined", "joined", "exact_account_self"
				return 200, result
			}
		}
		return 403, fail("not_joined")
	default:
		return legacyCommunity(req.peer, tree, revision, now)
	}
	return 200, result
}

// The account observation slot serializes fingerprint and revision changes.
// An SQLite wait must leave both the account and SDK locks available. Every success
// re-reads the source. SQLite orders changed observations across restarts
// and shares the existing account-local high-water mark with legacy calls.
func (s *realSDK) communityRevision(ctx context.Context, a *account, epoch string, tree communityTree) (int64, error) {
	hash := sha256.New()
	hash.Write([]byte(epoch))
	if err := json.NewEncoder(hash).Encode(tree); err != nil {
		return 0, err
	}
	for _, child := range tree.Children {
		if child.Default {
			hash.Write([]byte(child.ID))
		}
	}
	var fingerprint [32]byte
	copy(fingerprint[:], hash.Sum(nil))
	if s.community.revision > 0 && s.community.fingerprint == fingerprint {
		return s.community.revision, nil
	}
	var revision int64
	err := a.db.QueryRowContext(ctx, `INSERT INTO metadata(k,v) VALUES('hierarchy_generation',1)
		ON CONFLICT(k) DO UPDATE SET v=v+1 WHERE typeof(v)='integer' AND v>=0 AND v<9007199254740991 RETURNING v`).Scan(&revision)
	if err != nil {
		return 0, err
	}
	s.community.fingerprint, s.community.revision = fingerprint, revision
	return revision, nil
}

func legacyCommunity(peer string, tree communityTree, revision int64, now string) (int, any) {
	out := hierarchySnapshot{Requested: peer, Root: tree.Root.ID, RootKind: tree.Root.Kind, Title: tree.Root.Title,
		Children: []hierarchyChild{}, State: "complete", ObservedAt: now, Generation: revision}
	if peer == tree.Root.ID {
		out.RequestedTitle, out.RequestedAccess = tree.Root.Title, tree.Root.Membership.State
	}
	for _, c := range tree.Children {
		out.Children = append(out.Children, hierarchyChild{c.ID, c.Title, c.Kind, c.Default, c.Membership.State})
		if c.ID == peer {
			out.RequestedTitle, out.RequestedAccess = c.Title, c.Membership.State
		}
	}
	if out.RequestedAccess != "joined" {
		return 403, fail("not_joined")
	}
	return 200, out
}
