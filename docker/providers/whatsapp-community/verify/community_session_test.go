package main

import (
	"context"
	"sync"
	"testing"
	"time"
)

func TestCommunityWireLateResponse(t *testing.T) {
	for _, change := range []string{"group-event", "account-generation", "sdk-epoch"} {
		t.Run(change, func(t *testing.T) {
			r := newCommunityRig(t)
			epoch := r.epoch(t)
			entered := make(chan struct{})
			release := make(chan struct{})
			var once sync.Once
			r.wire.before = func(tag, id string) {
				if tag == "query" && id == "101" {
					once.Do(func() { close(entered); <-release })
				}
			}
			type result struct {
				code int
				data obj
			}
			done := make(chan result, 1)
			go func() {
				code, data := r.read(t, fixtureAccount, r.token, "conversation-hierarchy", treeRequest(epoch))
				done <- result{code, data}
			}()
			select {
			case <-entered:
			case <-time.After(4 * time.Second):
				close(release)
				t.Fatal("wire read did not start")
			}
			r.post(t, treeRequest(epoch), 429)
			switch change {
			case "group-event":
				r.groupChanged()
			case "account-generation":
				r.account.mu.Lock()
				r.account.epoch++
				r.account.mu.Unlock()
			case "sdk-epoch":
				r.sdk.mu.Lock()
				r.sdk.epoch++
				r.sdk.mu.Unlock()
			}
			close(release)
			res := <-done
			if res.code != 409 || res.data["tree"] != nil {
				t.Fatal(res)
			}
			fresh := r.epoch(t)
			if fresh == epoch {
				t.Fatal("epoch reused")
			}
			r.post(t, treeRequest(epoch), 409)
			r.nextWindow()
			checkedTree(t, r.post(t, treeRequest(fresh), 200), 1)
		})
	}
}

func TestCommunityWireRestart(t *testing.T) {
	r := newCommunityRig(t)
	epoch := r.epoch(t)
	// Represents the durable ordinal left by the previously pinned gateway.
	if _, err := r.account.db.Exec("INSERT INTO metadata(k,v) VALUES('hierarchy_generation',41)"); err != nil {
		t.Fatal(err)
	}
	_, _, before := checkedTree(t, r.post(t, treeRequest(epoch), 200), 1)
	if before != 42 {
		t.Fatal(before)
	}
	if err := r.sdk.store.Close(); err != nil {
		t.Fatal(err)
	}
	if err := r.account.db.Close(); err != nil {
		t.Fatal(err)
	}
	r.service.mu.Lock()
	delete(r.service.accounts, fixtureAccount)
	r.service.mu.Unlock()
	fresh := r.epoch(t)
	if fresh == epoch {
		t.Fatal("account reopen reused epoch")
	}
	r.post(t, treeRequest(epoch), 409)
	_, _, after := checkedTree(t, r.post(t, treeRequest(fresh), 200), 1)
	if after <= before {
		t.Fatalf("revision %v -> %v", before, after)
	}
}

func TestCommunityWireStorageFence(t *testing.T) {
	r := newCommunityRig(t)
	epoch := r.epoch(t)
	conn, err := r.account.db.Conn(context.Background())
	if err != nil {
		t.Fatal(err)
	}
	defer conn.Close()
	waitStart := r.account.db.Stats().WaitCount
	type response struct {
		code int
		data obj
	}
	done := make(chan response, 1)
	go func() {
		code, data := r.read(t, fixtureAccount, r.token, "conversation-hierarchy", treeRequest(epoch))
		done <- response{code, data}
	}()
	deadline := time.Now().Add(2 * time.Second)
	for r.account.db.Stats().WaitCount == waitStart && time.Now().Before(deadline) {
		time.Sleep(time.Millisecond)
	}
	if r.account.db.Stats().WaitCount == waitStart {
		t.Fatal("no pending SQLite revision")
	}
	if !r.account.mu.TryLock() {
		t.Fatal("SQLite wait blocked the account")
	}
	r.account.epoch++
	r.account.mu.Unlock()
	if fresh := r.epoch(t); fresh == epoch {
		t.Fatal("epoch not refreshed during SQLite wait")
	}
	if err := conn.Close(); err != nil {
		t.Fatal(err)
	}
	res := <-done
	if res.code != 409 || res.data["tree"] != nil || res.data["generation"] != nil {
		t.Fatal(res)
	}
}
