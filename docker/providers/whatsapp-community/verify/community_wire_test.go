package main

import (
	"context"
	"fmt"
	"strconv"
	"sync/atomic"

	whatsmeow "github.com/polymorfa/hypermeow"
	bin "github.com/polymorfa/hypermeow/binary"
	"github.com/polymorfa/hypermeow/types"
)

type syntheticConnection struct{ providerConnection }

func (syntheticConnection) IsLoggedIn() bool  { return true }
func (syntheticConnection) IsConnected() bool { return true }

// The only implemented transport operation carries already-marshaled IQs.
// Other ShadowRelay methods panic if the hierarchy attempts any unrelated work.
type communityWire struct {
	whatsmeow.ShadowRelay
	client   *whatsmeow.Client
	channel  *channelWire
	mode     string
	before   func(string, string)
	count    atomic.Int32
	listings atomic.Int32
}

func decodeFrame(data []byte) (*bin.Node, error) {
	raw, err := bin.Unpack(data)
	if err != nil {
		return nil, err
	}
	return bin.Unmarshal(raw)
}

func (w *communityWire) SendNode(ctx context.Context, data []byte) error {
	node, err := decodeFrame(data)
	if err != nil {
		return err
	}
	to, ok := node.Attrs["to"].(types.JID)
	rows := node.GetChildren()
	if w.channel != nil && node.Attrs["xmlns"] == "w:mex" {
		return w.mex(ctx, node)
	}
	if node.Tag != "iq" || node.Attrs["type"] != "get" || node.Attrs["xmlns"] != "w:g2" || !ok || !communityID(to.String()) || len(rows) != 1 {
		return fmt.Errorf("unexpected outgoing operation")
	}
	w.count.Add(1)
	tag := rows[0].Tag
	if w.before != nil {
		w.before(tag, to.User)
	}
	res := bin.Node{Tag: "iq", Attrs: bin.Attrs{"type": "result", "id": node.Attrs["id"], "from": to}}
	switch tag {
	case "sub_groups":
		if to.User != "100" {
			return fmt.Errorf("list queried outside selected root")
		}
		res.Content = []bin.Node{w.list()}
		if w.channel != nil {
			w.addChannel(&res)
		}
	case "query":
		if rows[0].Attrs["request"] != "interactive" {
			return fmt.Errorf("expected interactive group query")
		}
		if ((w.mode == "revoked" || w.mode == "mid-revoke" && w.listings.Load()%2 == 0) && to.User != "100") || w.mode == "root-revoked" {
			res.Attrs["type"] = "error"
			res.Content = []bin.Node{{Tag: "error", Attrs: bin.Attrs{"code": "403", "text": "forbidden"}}}
		} else if w.mode == "not-found" && to.User != "100" {
			res.Attrs["type"] = "error"
			res.Content = []bin.Node{{Tag: "error", Attrs: bin.Attrs{"code": "404", "text": "item-not-found"}}}
		} else {
			res.Content = []bin.Node{w.group(to)}
		}
	default:
		return fmt.Errorf("unexpected group tag %q", tag)
	}
	if w.mode == "foreign-issuer" {
		res.Attrs["from"] = types.NewJID("999", types.GroupServer)
	}
	return w.respond(ctx, res)
}

func (w *communityWire) respond(ctx context.Context, res bin.Node) error {
	encoded, err := bin.Marshal(res)
	if err != nil {
		return err
	}
	response, err := decodeFrame(encoded)
	if err != nil {
		return err
	}
	return w.client.InjectNode(ctx, response)
}

func (w *communityWire) list() bin.Node {
	n := w.listings.Add(1)
	count := 1
	switch w.mode {
	case "empty":
		count = 0
	case "limit":
		count = hierarchyChildLimit
	case "oversized":
		count = hierarchyChildLimit + 1
	case "duplicate":
		count = 2
	}
	var rows []bin.Node
	for i := 0; i < count; i++ {
		id := strconv.Itoa(101 + i)
		if w.mode == "duplicate" {
			id = "101"
		}
		if w.mode == "relinked" || (w.mode == "moving" && n%2 == 0) {
			id = "102"
		}
		rows = append(rows, bin.Node{Tag: "group", Attrs: bin.Attrs{"id": id, "subject": "Group " + id}})
	}
	node := bin.Node{Tag: "sub_groups", Content: rows}
	switch w.mode {
	case "partial":
		node.Content = []bin.Node{{Tag: "continuation"}}
	case "cursor":
		node.Attrs = bin.Attrs{"cursor": "next"}
	case "bytes":
		node.Content = []byte("partial list")
	}
	return node
}

func (w *communityWire) group(jid types.JID) bin.Node {
	device := w.client.Store
	person := bin.Node{Tag: "participant", Attrs: bin.Attrs{"jid": device.GetLID()}}
	var rows []bin.Node
	if jid.User == "100" {
		person.Attrs["jid"] = device.GetJID().ToNonAD()
		if w.mode != "ordinary" {
			rows = append(rows, bin.Node{Tag: "parent"})
		}
	} else if w.mode != "missing-parent" {
		parent := "100"
		if w.mode == "wrong-parent" {
			parent = "900"
		}
		rows = append(rows, bin.Node{Tag: "linked_parent", Attrs: bin.Attrs{"jid": types.NewJID(parent, types.GroupServer)}})
	}
	if (w.mode == "unknown" && jid.User != "100") || (w.mode == "root-unknown" && jid.User == "100") {
		person.Attrs["jid"] = types.NewJID("777", types.DefaultUserServer)
	}
	if w.mode == "conflicting-self" && jid.User != "100" {
		person.Attrs["phone_number"] = types.NewJID("777", types.DefaultUserServer)
	}
	if w.mode == "pending" && jid.User != "100" {
		person.Content = []bin.Node{{Tag: "add_request"}}
	}
	rows = append(rows, person)
	attrs := bin.Attrs{"id": jid.User, "subject": "Group " + jid.User}
	if w.mode == "short-roster" {
		attrs["size"] = "2"
	}
	if w.mode == "partial-group" {
		rows = append(rows, bin.Node{Tag: "continuation"})
	}
	return bin.Node{Tag: "group", Attrs: attrs, Content: rows}
}
