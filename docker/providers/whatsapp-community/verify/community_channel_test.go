package main

import (
	"strings"
	"testing"

	"github.com/polymorfa/hypermeow/proto/waHistorySync"
	"github.com/polymorfa/hypermeow/types"
	"google.golang.org/protobuf/proto"
)

func newChannelRig(t *testing.T) *communityRig {
	t.Helper()
	r := newCommunityRig(t)
	r.wire.channel = &channelWire{}
	client := r.wire.client
	client.DisableHistorySyncReceipt = true
	client.DisableHistorySyncMediaDelete = true
	client.DisableHistorySyncStorage = true
	return r
}

func channelHistory() *waHistorySync.HistorySync {
	return &waHistorySync.HistorySync{
		SyncType: waHistorySync.HistorySync_RECENT.Enum(), Progress: proto.Uint32(100),
		Conversations: []*waHistorySync.Conversation{
			{ID: proto.String(channelTarget), ParentGroupID: proto.String("100@g.us"), AccountLid: proto.String("881131@lid")},
			{ID: proto.String("100@g.us"), IsParentGroup: proto.Bool(true)},
			{ID: proto.String("120363000000103@newsletter")},
		},
	}
}

func channelPair(epoch string) obj {
	request := pairRequest(epoch)
	request["child_external_id"] = channelTarget
	return request
}

func checkedChannelTree(t *testing.T, out obj) float64 {
	t.Helper()
	tree := out["tree"].(obj)
	children := tree["children"].([]any)
	root := tree["root"].(obj)
	if len(children) != 2 || tree["listedCount"] != float64(2) || tree["listing"] != "exhausted" || tree["status"] != "complete" ||
		root["kind"] != "community" || root["id"] != "100@g.us" || root["membership"].(obj)["state"] != "joined" || out["account_id"] != fixtureAccount {
		t.Fatal(out)
	}
	group, channel := children[0].(obj), children[1].(obj)
	if group["kind"] != "group" || group["id"] != "101@g.us" || channel["kind"] != "channel" || channel["id"] != channelTarget ||
		channel["parentId"] != root["id"] || channel["title"] != channelTitle || channel["membership"].(obj)["id"] != channelTarget ||
		channel["membership"].(obj)["state"] != "joined" || channel["membership"].(obj)["evidence"] != "exact_account_self" {
		t.Fatal(children)
	}
	for _, private := range []string{"@lid", "@s.whatsapp.net", "viewer", "role", "991131", "881131"} {
		if strings.Contains(mustJSON(out), private) {
			t.Fatal("private identity leaked")
		}
	}
	return out["generation"].(float64)
}

func TestCommunityWireChannelSource(t *testing.T) {
	r := newChannelRig(t)
	links, err := r.wire.client.GetSubGroups(t.Context(), types.NewJID("100", types.GroupServer))
	if err != nil || len(links) != 2 || links[0].JID.Server != types.GroupServer || links[1].JID.String() != channelTarget ||
		links[1].JID.Server != types.NewsletterServer || links[1].Name != channelTitle || links[1].IsDefaultSubGroup {
		t.Fatal("SDK GroupLinkTarget", links, err)
	}
	before := r.epoch(t)
	r.post(t, treeRequest(before), 503)
	r.syncChannel(t, channelHistory(), true)
	epoch := r.epoch(t)
	if before == epoch {
		t.Fatal("missing history epoch")
	}
	r.post(t, treeRequest(before), 409)
	r.nextWindow()
	initial := r.post(t, treeRequest(epoch), 200)
	generation := checkedChannelTree(t, initial)
	t.Log("channel tree", mustJSON(initial))
	if initial["runtime_epoch"] != epoch || r.wire.channel.profiles.Load() != 2 || r.wire.channel.subscriptions.Load() != 2 {
		t.Fatal("missing independent confirmation")
	}
	r.nextWindow()
	pair := r.post(t, channelPair(epoch), 200)
	if len(pair) != 10 || pair["child_external_id"] != channelTarget || pair["root_external_id"] != "100@g.us" || pair["generation"] != generation ||
		pair["evidence"] != "exact_account_self" || pair["root_membership"] != "joined" || pair["child_membership"] != "joined" || pair["runtime_epoch"] != epoch {
		t.Fatal(pair)
	}
	t.Log("channel pair", mustJSON(pair))
	r.nextWindow()
	other := channelPair(epoch)
	other["child_external_id"] = "120363000000102@g.us"
	r.post(t, other, 403)
	r.nextWindow()
	r.post(t, pairRequest(epoch), 200)
	r.wire.channel.mode = "unlinked"
	r.nextWindow()
	r.post(t, channelPair(epoch), 403)
	r.nextWindow()
	_, _, after := checkedTree(t, r.post(t, treeRequest(epoch), 200), 1)
	if after <= generation {
		t.Fatal("link removal did not advance revision")
	}
}

func TestCommunityWireChannelOrigin(t *testing.T) {
	r := newChannelRig(t)
	epoch := r.epoch(t)
	r.syncChannel(t, channelHistory(), false)
	if r.epoch(t) != epoch {
		t.Fatal("foreign history")
	}
	r.post(t, channelPair(epoch), 503)
	for _, mode := range []string{"wrong-parent", "other-channel", "duplicate", "partial", "terminated", "suspended", "foreign-lid", "group", "no-parent", "default", "new-jid", "missing-account"} {
		t.Run(mode, func(t *testing.T) {
			data := channelHistory()
			row := data.Conversations[0]
			switch mode {
			case "wrong-parent":
				row.ParentGroupID = proto.String("900@g.us")
			case "other-channel":
				row.ID = proto.String("999@newsletter")
			case "duplicate":
				data.Conversations = append(data.Conversations, row)
			case "partial":
				data.Progress = proto.Uint32(85)
			case "terminated":
				row.Terminated = proto.Bool(true)
			case "suspended":
				row.Suspended = proto.Bool(true)
			case "foreign-lid":
				row.AccountLid = proto.String("777@lid")
			case "group":
				row.ID = proto.String("120363000000102@g.us")
			case "no-parent":
				row.ParentGroupID = nil
			case "default":
				row.IsDefaultSubgroup = proto.Bool(true)
			case "new-jid":
				row.NewJID = proto.String("999@newsletter")
			case "missing-account":
				row.AccountLid = proto.String("")
			}
			r.syncChannel(t, data, true)
			r.nextWindow()
			r.post(t, treeRequest(r.epoch(t)), 503)
		})
	}
	if r.wire.channel.profiles.Load() != 0 || r.wire.channel.subscriptions.Load() != 0 {
		t.Fatal("unrelated MEX call")
	}
}

func TestCommunityWireChannelMembership(t *testing.T) {
	r := newChannelRig(t)
	r.syncChannel(t, channelHistory(), true)
	epoch := r.epoch(t)
	for _, mode := range []string{"admin", "owner"} {
		r.wire.channel.mode = mode
		r.nextWindow()
		checkedChannelTree(t, r.post(t, treeRequest(epoch), 200))
	}
	for _, mode := range []string{"wrong-target", "moved", "missing-issuer", "foreign-recipient", "default", "ambiguous", "duplicate",
		"absent", "other-subscription", "duplicate-subscription", "no-role", "mid-revoke", "guest", "invalid-role", "admin-mismatch",
		"suspended", "other-profile", "other-name", "invite", "partial", "null"} {
		t.Run(mode, func(t *testing.T) {
			r.wire.channel.mode = mode
			r.wire.channel.subscriptions.Store(0)
			r.wire.listings.Store(0)
			r.nextWindow()
			r.post(t, channelPair(epoch), 503)
		})
	}
	for _, id := range []string{"@newsletter", "1:3@newsletter", "1@newsletter@x", "abc@newsletter", "1@broadcast", "1-2@newsletter"} {
		body := channelPair(epoch)
		body["child_external_id"] = id
		r.post(t, body, 422)
	}
	r.post(t, obj{"operation": "tree", "runtime_epoch": epoch, "external_conversation_id": channelTarget}, 422)
	code, foreign := r.read(t, outsideAccount, r.token, "conversation-hierarchy", channelPair(epoch))
	if code != 404 || foreign["evidence"] != nil {
		t.Fatal(code, foreign)
	}
}

func TestCommunityWireChannelRevoke(t *testing.T) {
	for _, change := range []string{"leave", "join", "session", "generation", "group"} {
		t.Run(change, func(t *testing.T) {
			r := newChannelRig(t)
			r.syncChannel(t, channelHistory(), true)
			epoch := r.epoch(t)
			first := checkedChannelTree(t, r.post(t, treeRequest(epoch), 200))
			r.wire.before = func(tag, id string) {
				if tag != "viewer" || r.wire.channel.profiles.Load() != 4 {
					return
				}
				switch change {
				case "session":
					r.sdk.mu.Lock()
					r.sdk.epoch++
					r.sdk.eventEpoch = r.sdk.epoch
					r.sdk.mu.Unlock()
				case "generation":
					r.account.mu.Lock()
					r.account.epoch++
					r.account.mu.Unlock()
				case "group":
					r.groupChanged()
				default:
					r.subscriptionEvent(t, change)
				}
			}
			r.nextWindow()
			r.post(t, channelPair(epoch), 409)
			r.post(t, treeRequest(epoch), 409)
			fresh := r.epoch(t)
			if epoch == fresh {
				t.Fatal("old epoch")
			}
			r.nextWindow()
			r.post(t, channelPair(fresh), 503)
			r.syncChannel(t, channelHistory(), true)
			r.nextWindow()
			if checkedChannelTree(t, r.post(t, treeRequest(r.epoch(t)), 200)) <= first {
				t.Fatal("reused generation")
			}
		})
	}
}
