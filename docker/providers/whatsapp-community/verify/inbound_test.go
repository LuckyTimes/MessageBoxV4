package main

import (
	"context"
	"testing"

	"github.com/polymorfa/hypermeow/types"
)

func TestInboundConversationAndAuthor(t *testing.T) {
	s, _ := fixture(t)
	a, _ := s.get("a")
	instance, err := newSDK(t.TempDir(), "a", a)
	if err != nil {
		t.Fatal(err)
	}
	sdk := instance.(*realSDK)
	defer sdk.store.Close()
	client := sdk.current()
	// The unpaired fixture has the same account-local map as a saved SDK device.
	client.Store.LIDs = sdk.store.LIDMap
	pn := types.NewJID("1234567", types.DefaultUserServer)
	lid := types.NewJID("9007199254740993", types.HiddenUserServer)
	other := types.NewJID("7654321", types.DefaultUserServer)
	group := types.NewJID("120363000000057", types.GroupServer)
	channel := types.NewJID("120363000000102", types.NewsletterServer)

	emit := func(id string, chat, sender types.JID, grouped, own bool, server int) obj {
		t.Helper()
		ev := correctionEvent("", "", id, own)
		ev.Info.Chat, ev.Info.Sender = chat, sender
		ev.Info.IsGroup, ev.Info.ServerID = grouped, server
		ev.Info.SenderAlt = pn
		if client.DangerousInternals().DispatchEvent(ev) {
			t.Fatal("SDK callback failed")
		}
		p := eventPayload(t, a)
		if p["external_message_id"] != id || p["external_conversation_id"] != chat.String() ||
			p["identity"].(map[string]any)["external_peer_id"] != chat.String() {
			t.Fatal("conversation identity lost")
		}
		return p
	}
	if emit("advertised", pn, lid, false, false, 0)["conversation_kind"] != "unknown" {
		t.Fatal("an advertised alias is not account proof")
	}
	if err := client.Store.LIDs.PutLIDMapping(context.Background(), lid, pn); err != nil {
		t.Fatal(err)
	}
	for _, pair := range [][2]types.JID{{pn, lid}, {lid, pn}} {
		p := emit(pair[0].String(), pair[0], pair[1], false, false, 0)
		if p["conversation_kind"] != "direct" || p["sender"].(map[string]any)["external_peer_id"] != pair[1].String() {
			t.Fatal("reciprocal identity lost")
		}
	}
	if emit("different", other, lid, false, false, 0)["conversation_kind"] != "unknown" {
		t.Fatal("crossed alias")
	}
	for _, peer := range []types.JID{pn, group} {
		p := emit("own"+peer.User, peer, other, peer == group, true, 0)
		if p["sender"] != nil || p["direction"] != "outbound" {
			t.Fatal("self echo presented as a contact")
		}
	}
	p := emit("member", group, lid, true, false, 0)
	if p["conversation_kind"] != "group" || p["sender"].(map[string]any)["external_peer_id"] != lid.String() {
		t.Fatal("member replaced group identity")
	}
	if emit("channel", channel, channel, false, false, 10)["conversation_kind"] != "channel" ||
		emit("unproven", channel, channel, false, false, 0)["conversation_kind"] != "unknown" ||
		emit("wrong-author", channel, pn, false, false, 10)["conversation_kind"] != "unknown" ||
		emit("wrong-chat", pn, pn, true, false, 0)["conversation_kind"] != "unknown" {
		t.Fatal("missing or contradictory envelope evidence")
	}
	waitGroupWorker(t, sdk)
	sdk.mu.Lock()
	sdk.epoch++
	sdk.mu.Unlock()
	client.DangerousInternals().DispatchEvent(correctionEvent("1234567", "1234567", "late", false))
	if eventPayload(t, a)["external_message_id"] != "wrong-chat" {
		t.Fatal("revoked client published a message")
	}
}
