package main

import (
	"context"
	"errors"
	"slices"
	"sort"
	"sync"

	whatsmeow "github.com/polymorfa/hypermeow"
	waBinary "github.com/polymorfa/hypermeow/binary"
	"github.com/polymorfa/hypermeow/types"
)

var (
	errCommunityUnknown = errors.New("unconfirmed community")
	errNotMember        = errors.New("account not in group")
)

type communitySource struct {
	channels *communityChannelLinks
	client   *whatsmeow.Client
	pn, lid  types.JID
}

func communityID(id string) bool { return len(id) <= 128 && validGroup(id) }

// Use the pinned SDK's group IQs. Its convenience GetSubGroups discards
// unrecognized children, so that slice alone cannot certify exhaustion.
func (s communitySource) read(ctx context.Context, jid types.JID, request waBinary.Node, tag string) (waBinary.Node, error) {
	resp, err := s.client.DangerousInternals().SendIQ(ctx, whatsmeow.DangerousInfoQuery{
		Namespace: "w:g2", Type: "get", To: jid, Content: []waBinary.Node{request}, NoRetry: true,
	})
	if resp == nil || ctx.Err() != nil {
		return waBinary.Node{}, errCommunityUnknown
	}
	for key := range resp.Attrs {
		switch key {
		case "id", "from", "to", "xmlns", "type", "t":
		default:
			return waBinary.Node{}, errCommunityUnknown
		}
	}
	if to, present := resp.Attrs["to"]; present && !s.communityRecipient(to) {
		return waBinary.Node{}, errCommunityUnknown
	}
	if resp.Attrs["from"] != jid {
		return waBinary.Node{}, errCommunityUnknown
	}
	rows := resp.GetChildren()
	if err != nil {
		// The pinned getGroupInfo maps this exact group IQ failure to ErrNotInGroup.
		if request.Tag == "query" && errors.Is(err, whatsmeow.ErrIQForbidden) &&
			len(rows) == 1 && rows[0].Tag == "error" {
			return waBinary.Node{}, errNotMember
		}
		return waBinary.Node{}, errCommunityUnknown
	}
	if len(rows) != 1 || rows[0].Tag != tag {
		return waBinary.Node{}, errCommunityUnknown
	}
	return rows[0], nil
}

type communityLink struct {
	role      types.NewsletterRole
	id        types.JID
	title     string
	isDefault bool
}

func (s communitySource) links(ctx context.Context, root types.JID) ([]communityLink, error) {
	list, err := s.read(ctx, root, waBinary.Node{Tag: "sub_groups"}, "sub_groups")
	if err != nil {
		return nil, err
	}
	rows, nodes := list.Content.([]waBinary.Node)
	if len(list.Attrs) != 0 || (!nodes && list.Content != nil) || len(rows) > hierarchyChildLimit {
		return nil, errCommunityUnknown
	}
	links := make([]communityLink, 0, len(rows))
	seen := map[types.JID]bool{root: true}
	for _, row := range rows {
		attrs := row.AttrGetter()
		id := attrs.OptionalJIDOrEmpty("jid")
		if _, has := row.Attrs["id"]; has {
			user := attrs.String("id")
			if !id.IsEmpty() && id.User != user {
				return nil, errCommunityUnknown
			}
			if id.IsEmpty() {
				id = types.NewJID(user, types.GroupServer)
			}
		}
		title := attrs.String("subject")
		if row.Tag != "group" || !attrs.OK() || !validCommunityTarget(row, id) || seen[id] || !validGroupTitle(title) {
			return nil, errCommunityUnknown
		}
		seen[id] = true
		_, isDefault := row.GetOptionalChildByTag("default_sub_group")
		links = append(links, communityLink{id: id, title: title, isDefault: isDefault})
	}
	sort.Slice(links, func(i, j int) bool { return links[i].id.String() < links[j].id.String() })
	return links, nil
}

func (s communitySource) child(ctx context.Context, root string, link communityLink) (communityChild, error) {
	if link.id.Server == types.NewsletterServer {
		return s.channel(ctx, root, link)
	}
	id := link.id.String()
	state := "joined"
	info, err := s.group(ctx, link.id)
	switch {
	case errors.Is(err, errNotMember):
		state = "not_joined"
	case err != nil || info.IsParent || info.LinkedParentJID.String() != root || info.Name != link.title || info.IsDefaultSubGroup != link.isDefault:
		return communityChild{}, errCommunityUnknown
	}
	return communityChild{communityNode{id, "group", link.title, member(id, state)}, root, link.isDefault}, nil
}

// A bounded batch keeps the original request deadline and waits for every
// pending read before releasing the account's single observation slot.
func (s communitySource) children(ctx context.Context, root types.JID) ([]communityChild, error) {
	links, err := s.links(ctx, root)
	if err != nil {
		return nil, err
	}
	if err := s.confirmChannelLinks(ctx, root, links); err != nil {
		return nil, err
	}
	rows := make([]communityChild, len(links))
	ctx, cancel := context.WithCancel(ctx)
	defer cancel()
	const concurrency = 8
	for start := 0; start < len(links); start += concurrency {
		var batch sync.WaitGroup
		for i := start; i < min(start+concurrency, len(links)); i++ {
			batch.Go(func() {
				child, err := s.child(ctx, root.String(), links[i])
				if err != nil {
					cancel()
					return
				}
				rows[i] = child
			})
		}
		batch.Wait()
		if ctx.Err() != nil {
			return nil, errCommunityUnknown
		}
	}
	return rows, nil
}

type communityMembership struct {
	State    string `json:"state"`
	Evidence string `json:"evidence"`
	ID       string `json:"id"`
}

func member(id, state string) communityMembership {
	return communityMembership{state, "exact_account_self", id}
}

type communityNode struct {
	ID         string              `json:"id"`
	Kind       string              `json:"kind"`
	Title      string              `json:"title"`
	Membership communityMembership `json:"membership"`
}

type communityChild struct {
	communityNode
	ParentID string `json:"parentId"`
	Default  bool   `json:"-"`
}

type communityTree struct {
	Status      string           `json:"status"`
	Listing     string           `json:"listing"`
	ListedCount int              `json:"listedCount"`
	Root        communityNode    `json:"root"`
	Children    []communityChild `json:"children"`
}

func (s communitySource) tree(ctx context.Context, root types.JID, allowOrdinary bool) (communityTree, error) {
	group, err := s.group(ctx, root)
	if err != nil {
		return communityTree{}, err
	}
	if !group.LinkedParentJID.IsEmpty() || (!group.IsParent && !allowOrdinary) {
		return communityTree{}, errCommunityUnknown
	}
	kind := "group"
	children := []communityChild{}
	if group.IsParent {
		kind = "community"
		children, err = s.children(ctx, root)
		if err != nil {
			return communityTree{}, err
		}
	}
	id := root.String()
	return communityTree{"complete", "exhausted", len(children), communityNode{id, kind, group.Name, member(id, "joined")}, children}, nil
}

func (s communitySource) observe(ctx context.Context, req communityRequest) (communityTree, error) {
	root, _ := types.ParseJID(req.peer)
	legacy := req.operation == ""
	if legacy {
		group, err := s.group(ctx, root)
		if err != nil {
			return communityTree{}, err
		}
		if !group.LinkedParentJID.IsEmpty() {
			root = group.LinkedParentJID
		}
	}
	first, err := s.tree(ctx, root, legacy)
	if err != nil {
		return communityTree{}, err
	}
	// The upstream queries are separate reads. Recheck both membership and
	// links before publishing, even if a change notification has not arrived.
	second, err := s.tree(ctx, root, legacy)
	if err != nil {
		return communityTree{}, err
	}
	if first.Root != second.Root || !slices.Equal(first.Children, second.Children) {
		return communityTree{}, errCommunityUnknown
	}
	return second, nil
}
