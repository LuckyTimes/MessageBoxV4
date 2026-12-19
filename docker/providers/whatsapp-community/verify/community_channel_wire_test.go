package main

import (
	"bytes"
	"compress/zlib"
	"context"
	"encoding/json"
	"fmt"
	"sync/atomic"
	"testing"
	"time"

	bin "github.com/polymorfa/hypermeow/binary"
	"github.com/polymorfa/hypermeow/proto/waE2E"
	"github.com/polymorfa/hypermeow/proto/waHistorySync"
	"github.com/polymorfa/hypermeow/types"
	"github.com/polymorfa/hypermeow/types/events"
	"google.golang.org/protobuf/proto"
)

const channelTarget = "120363000000102@newsletter"
const channelTitle = "Community news"

type channelWire struct {
	mode          string
	subscriptions atomic.Int32
	profiles      atomic.Int32
}

func (w *communityWire) addChannel(res *bin.Node) {
	channel, _ := types.ParseJID(channelTarget)
	item := bin.Node{Tag: "group", Attrs: bin.Attrs{"jid": channel, "subject": channelTitle}}
	switch w.channel.mode {
	case "foreign-recipient":
		res.Attrs["to"] = types.NewJID("999", types.DefaultUserServer)
	case "missing-issuer":
		delete(res.Attrs, "from")
	case "default":
		item.Content = []bin.Node{{Tag: "default_sub_group"}}
	case "ambiguous":
		item.Attrs["id"] = channel.User
	case "moved":
		if w.listings.Load()%2 == 0 {
			return
		}
	case "wrong-target":
		item.Attrs["jid"] = types.NewJID("123", types.NewsletterServer)
	case "unlinked":
		return
	}
	list := res.GetChildren()[0]
	children := append(list.GetChildren(), item)
	if w.channel.mode == "duplicate" {
		children = append(children, item)
	}
	list.Content = children
	res.Content = []bin.Node{list}
}

func (w *communityWire) mex(ctx context.Context, node *bin.Node) error {
	rows := node.GetChildren()
	if node.Tag != "iq" || node.Attrs["type"] != "get" || node.Attrs["to"] != types.ServerJID || len(rows) != 1 || rows[0].Tag != "query" {
		return fmt.Errorf("unexpected newsletter operation: %v", node.Attrs)
	}
	var request struct{ Variables obj }
	payload, ok := rows[0].Content.([]byte)
	if !ok || json.Unmarshal(payload, &request) != nil || request.Variables == nil {
		return fmt.Errorf("invalid mex variables")
	}
	var response obj
	switch rows[0].Attrs["query_id"] {
	case "6388546374527196", "8621797084555037":
		if len(request.Variables) != 0 {
			return fmt.Errorf("subscriptions must belong to this session")
		}
		w.channel.subscriptions.Add(1)
		response = w.subscriptions()
	case "6563316087068696", "9779843322044422":
		input, ok := request.Variables["input"].(obj)
		if !ok || input["type"] != "JID" || input["key"] != channelTarget || request.Variables["fetch_viewer_metadata"] != true {
			return fmt.Errorf("expected exact viewer lookup")
		}
		w.channel.profiles.Add(1)
		if w.before != nil {
			w.before("viewer", channelTarget)
		}
		response = w.viewer()
	default:
		return fmt.Errorf("unexpected mex query")
	}
	raw, err := json.Marshal(response)
	if err != nil {
		return err
	}
	res := bin.Node{Tag: "iq", Attrs: bin.Attrs{"type": "result", "from": types.ServerJID, "id": node.Attrs["id"]},
		Content: []bin.Node{{Tag: "result", Content: raw}}}
	return w.respond(ctx, res)
}

func (w *communityWire) newsletter() obj {
	role := "SUBSCRIBER"
	if w.channel.mode == "admin" || w.channel.mode == "owner" {
		role = w.channel.mode
	}
	return obj{"id": channelTarget, "state": obj{"type": "ACTIVE"}, "thread_metadata": obj{"name": obj{"text": channelTitle}}, "viewer_metadata": obj{"role": role}}
}

func (w *communityWire) subscriptions() obj {
	entry := w.newsletter()
	rows := []obj{entry}
	switch w.channel.mode {
	case "absent":
		rows = nil
	case "other-subscription":
		entry["id"] = "123@newsletter"
	case "duplicate-subscription":
		rows = append(rows, entry)
	case "no-role":
		delete(entry, "viewer_metadata")
	case "mid-revoke":
		if w.channel.subscriptions.Load()%2 == 0 {
			rows = []obj{}
		}
	}
	return obj{"data": obj{"xwa2_newsletter_subscribed": rows}}
}

func (w *communityWire) viewer() obj {
	entry := w.newsletter()
	out := obj{"data": obj{"xwa2_newsletter": entry}}
	switch w.channel.mode {
	case "admin-mismatch":
		entry["viewer_metadata"] = obj{"role": "admin"}
	case "guest", "invalid-role":
		entry["viewer_metadata"] = obj{"role": w.channel.mode}
	case "suspended":
		entry["state"] = obj{"type": "SUSPENDED"}
	case "other-profile":
		entry["id"] = "123@newsletter"
	case "other-name":
		entry["thread_metadata"] = obj{"name": obj{"text": "Foreign"}}
	case "invite":
		delete(entry, "viewer_metadata")
	case "partial":
		out["errors"] = []obj{{"message": "partial"}}
	case "null":
		return obj{"data": obj{"xwa2_newsletter": nil}}
	}
	return out
}

func channelSync(t *testing.T, data *waHistorySync.HistorySync) *waE2E.Message {
	t.Helper()
	raw, err := proto.Marshal(data)
	if err != nil {
		t.Fatal(err)
	}
	var compressed bytes.Buffer
	z := zlib.NewWriter(&compressed)
	if _, err := z.Write(raw); err != nil {
		t.Fatal(err)
	}
	if err := z.Close(); err != nil {
		t.Fatal(err)
	}
	return &waE2E.Message{ProtocolMessage: &waE2E.ProtocolMessage{
		Type:                    waE2E.ProtocolMessage_HISTORY_SYNC_NOTIFICATION.Enum(),
		HistorySyncNotification: &waE2E.HistorySyncNotification{InitialHistBootstrapInlinePayload: compressed.Bytes()},
	}}
}

// Drive the real self-only protocol handler, decompressor, protobuf decoder
// and registered auth callback. A shadow has no peer for receipts or deletion.
func (r *communityRig) syncChannel(t *testing.T, data *waHistorySync.HistorySync, self bool) {
	t.Helper()
	client := r.wire.client
	observed := make(chan string, 1)
	handler := client.AddEventHandler(func(raw any) {
		if ev, ok := raw.(*events.HistorySync); ok {
			observed <- ev.MessageID
		}
	})
	defer client.RemoveEventHandler(handler)
	info := &types.MessageInfo{MessageSource: types.MessageSource{IsFromMe: self, Sender: client.Store.GetJID()}, ID: "sync-131"}
	if !self {
		info.Sender = types.NewJID("777", types.DefaultUserServer)
	}
	if !client.DangerousInternals().HandleProtocolMessage(t.Context(), info, channelSync(t, data)) {
		t.Fatal("notification refused")
	}
	if !self {
		return
	}
	select {
	case id := <-observed:
		if id != info.ID {
			t.Fatal(id)
		}
	case <-time.After(3 * time.Second):
		t.Fatal("missing HistorySync callback")
	}
}

func (r *communityRig) subscriptionEvent(t *testing.T, action string) {
	t.Helper()
	raw, err := json.Marshal(obj{"data": obj{"xwa2_notify_newsletter_on_" + action: r.wire.newsletter()}})
	if err != nil {
		t.Fatal(err)
	}
	r.wire.client.DangerousInternals().HandleMexNotification(t.Context(), &bin.Node{Tag: "notification",
		Content: []bin.Node{{Tag: "update", Content: raw}}})
}
