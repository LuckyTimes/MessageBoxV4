package main

import (
	"context"

	waBinary "github.com/polymorfa/hypermeow/binary"
	"github.com/polymorfa/hypermeow/types"
)

func (s communitySource) group(ctx context.Context, jid types.JID) (*types.GroupInfo, error) {
	row, err := s.read(ctx, jid, waBinary.Node{Tag: "query", Attrs: waBinary.Attrs{"request": "interactive"}}, "group")
	if err != nil {
		return nil, err
	}
	// ParseGroupNode logs some malformed child attributes and still returns
	// a GroupInfo. Do not use a partial participant or parent as evidence.
	if !validCommunityGroup(row, jid) {
		return nil, errCommunityUnknown
	}
	info, err := s.client.DangerousInternals().ParseGroupNode(&row)
	if err != nil || info.JID != jid || !validGroupTitle(info.Name) || !s.confirmedSelf(info) {
		return nil, errCommunityUnknown
	}
	return info, nil
}

func validCommunityGroup(row waBinary.Node, jid types.JID) bool {
	if other, ok := row.Attrs["jid"]; ok && other != jid {
		return false
	}
	// GroupInfo can carry a declared roster size; a short roster is partial.
	if _, ok := row.Attrs["size"]; ok {
		attrs := row.AttrGetter()
		if attrs.Int("size") != len(row.GetChildrenByTag("participant")) || !attrs.OK() {
			return false
		}
	}
	for _, key := range []string{"partial", "cursor", "next", "more", "continuation"} {
		if _, present := row.Attrs[key]; present {
			return false
		}
	}
	var parent, linked bool
	for _, child := range row.GetChildren() {
		attrs := child.AttrGetter()
		switch child.Tag {
		case "description", "announcement", "locked", "ephemeral", "member_add_mode", "default_sub_group", "incognito", "membership_approval_mode", "suspended":
			continue
		case "parent":
			if parent || linked {
				return false
			}
			parent = true
		case "linked_parent":
			id := attrs.JID("jid")
			if parent || linked || !communityID(id.String()) || id == jid {
				return false
			}
			linked = true
		case "participant":
			id := attrs.JID("jid")
			if id.User == "" {
				return false
			}
			attrs.OptionalJID("lid")
			attrs.OptionalJID("phone_number")
			errorCode := attrs.OptionalInt("error")
			if _, pending := child.GetOptionalChildByTag("add_request"); pending && errorCode == 0 {
				return false
			}
		default:
			return false
		}
		if !attrs.OK() {
			return false
		}
	}
	return true
}

// HyperMeow normalizes the primary participant JID into PhoneNumber or LID.
// When the response carries both identities, they must agree with this device.
func (s communitySource) confirmedSelf(info *types.GroupInfo) bool {
	pnKnown := s.pn.User != "" && s.pn.Server == types.DefaultUserServer
	lidKnown := s.lid.User != "" && s.lid.Server == types.HiddenUserServer
	joined := false
	for _, p := range info.Participants {
		if p.Error != 0 || p.AddRequest != nil {
			continue
		}
		pn, lid := p.PhoneNumber.ToNonAD(), p.LID.ToNonAD()
		if !(pnKnown && pn == s.pn || lidKnown && lid == s.lid) {
			continue
		}
		if pnKnown && !pn.IsEmpty() && pn != s.pn || lidKnown && !lid.IsEmpty() && lid != s.lid {
			return false
		}
		joined = true
	}
	return joined
}
