package main

import (
	"context"

	bin "github.com/polymorfa/hypermeow/binary"
	"github.com/polymorfa/hypermeow/proto/waHistorySync"
	"github.com/polymorfa/hypermeow/types"
	"github.com/polymorfa/hypermeow/types/events"
)

func channelID(id string) bool {
	jid, err := types.ParseJID(id)
	return err == nil && jid.String() == id && jid == types.NewJID(jid.User, types.NewsletterServer) && lookupLID.MatchString(jid.User)
}

func (s communitySource) communityRecipient(value any) bool {
	jid, ok := value.(types.JID)
	return ok && jid.User != "" && (jid.ToNonAD() == s.pn || jid.ToNonAD() == s.lid)
}

// HyperMeow parseGroupLinkTargetNode preserves an explicit jid. Its bare id
// fallback always denotes g.us. Never reinterpret that fallback or a default
// announcement subgroup as a newsletter.
func validCommunityTarget(row bin.Node, id types.JID) bool {
	if communityID(id.String()) {
		return true
	}
	if !channelID(id.String()) || id != types.NewJID(id.User, types.NewsletterServer) || row.Content != nil {
		return false
	}
	for key := range row.Attrs {
		if key != "jid" && key != "subject" && key != "s_t" {
			return false
		}
	}
	return row.Attrs["jid"] == id
}

// Immutable, account-local reverse edges, never an enumeration or a grant.
// The SDK only accepts HistorySync protocol messages from the same
// account. Conversation.ID (field 1) is the thread, parentGroupID (37) its
// parent. A sync cannot substitute for either current subscription query.
type communityChannelLinks struct {
	epoch   string
	parents map[string]string
}

func (s *realSDK) communityHistory(c authConnection, ev *events.HistorySync) {
	if s.a == nil || ev == nil || ev.Data == nil {
		return
	}
	s.a.mu.Lock()
	defer s.a.mu.Unlock()
	s.mu.Lock()
	defer s.mu.Unlock()
	if s.active != c || s.eventEpoch != s.epoch {
		return
	}
	session := s.communitySessionLocked(s.a, s.id)
	if session.epoch == "" {
		return
	}
	parents, relevant := channelParents(ev.Data, session.source.lid)
	if !relevant {
		return
	}
	s.community.change++
	s.community.channels = nil
	if ev.MessageID == "" || ev.Notification == nil || len(parents) == 0 {
		return
	}
	current := s.communitySessionLocked(s.a, s.id)
	s.community.channels = &communityChannelLinks{current.epoch, parents}
}

func channelParents(data *waHistorySync.HistorySync, lid types.JID) (map[string]string, bool) {
	parents := make(map[string]string)
	for _, row := range data.GetConversations() {
		id, parent := row.GetID(), row.GetParentGroupID()
		if !channelID(id) {
			continue
		}
		if _, duplicate := parents[id]; duplicate || len(parents) == hierarchyChildLimit || data.GetProgress() != 100 {
			return nil, true
		}
		// An unrelated subscription need not have a parent. Its empty entry can
		// never match a request and disallows a conflicting second occurrence.
		if parent == "" {
			parents[id] = ""
			continue
		}
		if !communityID(parent) || row.GetIsParentGroup() || row.GetIsDefaultSubgroup() ||
			row.GetSuspended() || row.GetTerminated() || row.GetOldJID() != "" || row.GetNewJID() != "" ||
			(row.AccountLid != nil && (lid.User == "" || row.GetAccountLid() != lid.String())) {
			return nil, true
		}
		parents[id] = parent
	}
	return parents, len(parents) > 0
}

func activeViewer(meta *types.NewsletterMetadata) types.NewsletterRole {
	if meta == nil || meta.State.Type != types.NewsletterStateActive || meta.ViewerMeta == nil {
		return ""
	}
	switch meta.ViewerMeta.Role {
	case types.NewsletterRoleSubscriber, types.NewsletterRoleAdmin, types.NewsletterRoleOwner:
		return meta.ViewerMeta.Role
	}
	return ""
}

// Read subscriptions for the authenticated viewer once per enumeration.
// Each candidate must occur exactly once and also match the reverse edge.
func (s communitySource) confirmChannelLinks(ctx context.Context, root types.JID, links []communityLink) error {
	wanted := make(map[types.JID]*communityLink)
	for i, link := range links {
		if link.id.Server != types.NewsletterServer {
			continue
		}
		if s.channels == nil || s.channels.parents[link.id.String()] != root.String() {
			return errCommunityUnknown
		}
		wanted[link.id] = &links[i]
	}
	if len(wanted) == 0 {
		return nil
	}
	if s.pn.User == "" || s.pn.Server != types.DefaultUserServer {
		return errCommunityUnknown
	}
	subscribed, err := s.client.GetSubscribedNewsletters(ctx)
	if err != nil {
		return errCommunityUnknown
	}
	for _, meta := range subscribed {
		if meta == nil {
			return errCommunityUnknown
		}
		if link := wanted[meta.ID]; link != nil {
			role := activeViewer(meta)
			if role == "" || link.role != "" || meta.ThreadMeta.Name.Text != link.title {
				return errCommunityUnknown
			}
			link.role = role
		}
	}
	for _, link := range wanted {
		if link.role == "" {
			return errCommunityUnknown
		}
	}
	return nil
}

func (s communitySource) channel(ctx context.Context, root string, link communityLink) (communityChild, error) {
	id := link.id.String()
	if link.role == "" || link.isDefault || s.channels == nil || s.channels.parents[id] != root {
		return communityChild{}, errCommunityUnknown
	}
	meta, err := s.client.GetNewsletterInfo(ctx, link.id)
	if err != nil || activeViewer(meta) != link.role || meta.ID != link.id || meta.ThreadMeta.Name.Text != link.title {
		return communityChild{}, errCommunityUnknown
	}
	node := communityNode{id, "channel", link.title, member(id, "joined")}
	return communityChild{communityNode: node, ParentID: root}, nil
}
