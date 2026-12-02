# D08 evidence — directed provider preservation matrix

Revision: **D08-r1**, 2026-11-09. Status: **prepared_waiting_dependencies**. [ADR](../../../decisions/0067-messagebox-provider-support.md).
FR-004, FR-006, FR-009, FR-010, FR-028; task audit capabilities UI-029/UI-035. CH identifiers are supporting references, not added task capabilities or dependencies.

## Evidence boundary and row semantics

Source baseline: c5148946340d06c9549ea3a539daab723c88fad5. Source paths below are relative to /home/vladimir/Documents/MessageBox/worktrees/v3. Evidence is inherited from [connector audit](../audit/03-connectors.md) §§2–5 and [UI audit](../audit/01-ui.md); no provider code/runtime/live state was re-audited here. Target HEAD observed: 5d2f32ef0ca42d7582840528a91cba08a749be0f.

Each row is provider × operation × direction. D=direct, G=group, C=channel, A=account operation with message kind not applicable. Slash-separated kinds expand into separate cases with the same result. WA receive parsers apply to evidenced D/G envelopes; the separate C-envelope unknown cannot inherit parser true. Parser true does not prove successful native delivery.

Hierarchy is an independent relationship flag, not a fourth kind. Children use their own D/G/C and ACL; parent visibility/discovery/membership never grants child access. Direct hierarchy is not applicable. Auth/account/service facts use direction n/a; messaging uses inbound/outbound; calls use incoming/outgoing. Opposite directions are never implied.

- **true**: audited V3 application implementation exists; static evidence K, not test PASS.
- **false**: explicit current application restriction/absence; static N, not a claim of permanent provider-network impossibility.
- **unknown**: insufficient evidence for this exact combination; static ?, no silent removal.
- Legacy L-TG: audit reports missing directional incoming map; raw operation field not enumerated.
- Legacy L-WA: payload omits implemented avatar/hierarchy/stories; raw field otherwise not enumerated.
- Legacy L-MAX: tri-state directional map exists, exact per-operation value not assumed unless explicitly stated in a row.

A missing field, explicit false and explicit null remain distinguishable. Every row inherits source baseline, its profile's conditions/scenarios/UI/recovery/owner and **fixture NOT RUN; live NOT RUN**. No DTO/test file/UI presence is live evidence. No SKIP or blocked_external execution result is fabricated for a run that never happened.

## Source index

| Ref | Audited source pointers at baseline | Trace |
|---|---|---|
| S01 | solutions/telegram/worker.py:446,451; solutions/whatsapp/adapter.go:218; solutions/max/service.py:238,262 | CH-003/024; FR-004 |
| S02 | solutions/telegram/worker.py:386,405,411; solutions/whatsapp/service.go:175; solutions/whatsapp/recovery.go:15,100,247; solutions/max/service.py:288,354,369,961 | CH-004/021; FR-004 |
| S03 | solutions/telegram/worker.py:510; solutions/whatsapp/adapter.go:317; solutions/max/service.py:816 | CH-005; UI-035 |
| S04 | solutions/telegram/worker.py:533,736; solutions/whatsapp/adapter.go:327; solutions/whatsapp/service.go:554; solutions/max/service.py:824 | CH-006/007; FR-006 |
| S05 | solutions/telegram/worker.py:58,550; solutions/whatsapp/adapter.go:427; solutions/whatsapp/content.go:169,457; solutions/max/service.py:548,714,734 | CH-008/009/010; FR-006/009 |
| S06 | solutions/telegram/worker.py:607; solutions/whatsapp/adapter.go:383; solutions/max/service.py:50,750,762 | CH-011; UI-035 |
| S07 | solutions/telegram/worker.py:578; solutions/whatsapp/adapter.go:408; solutions/max/service.py:879 | CH-014; FR-006; UI-035 |
| S08 | solutions/whatsapp/avatar.go:24,393,408; solutions/max/service.py:792; TG absence: audit §3 | CH-015; FR-009; UI-035 |
| S09 | solutions/whatsapp/group_metadata.go:26; solutions/whatsapp/community_metadata.go:43; UI/CommunityTree.tsx:10–31,40–86 | CH-016; FR-009; UI-035 |
| S10 | solutions/whatsapp/stories.go:101,321,492; solutions/max/service.py:879 stories=null; TG absence: audit §3 | CH-017; FR-009; UI-035 |
| S11 | solutions/telegram/calls.py:33; solutions/whatsapp/calls.go:247,367,435–444; solutions/whatsapp/calls_sdk.go:30,50; solutions/max/calls.py:33,57; solutions/max/service.py:217,434; solutions/max/calls_outgoing.py:20 | CH-018; FR-010; UI-029 |
| S12 | solutions/telegram/calls_media.py:26; solutions/telegram/calls_audio.py:1; solutions/whatsapp/calls_media.go:35; solutions/max/calls_media.py:24,71; solutions/max/calls_provider.py:30 | CH-019; FR-010 |
| S13 | solutions/telegram/calls_history.py:18,48; UI/CallServiceLine.tsx:1–16; UI/ConversationTimeline.tsx:33 | CH-020; FR-010 |
| S14 | solutions/telegram/worker.py:867; solutions/whatsapp/service.go:588,617; solutions/whatsapp/adapter.go:484; solutions/max/service.py:409,843 | CH-013; FR-006 |
| S15 | solutions/telegram/worker.py:136; solutions/whatsapp/service.go:497; solutions/max/service.py:937 | CH-012; FR-006 |
| S16 | solutions/max/service.py:548,621,750; solutions/max/media.py:16,24,67; solutions/whatsapp/content.go:23,43,84,235,393; solutions/whatsapp/history_refresh_guard.go:5,10 | CH-022/026; FR-006/009 |
| S17 | solutions/telegram/deploy/tunnel/start.py:24; solutions/max/network.py:8; solutions/max/compose.yaml:93; solutions/max/deploy/tunnel/start.py:1 | CH-023; FR-004/010 |
| S18 | solutions/telegram/worker.py:70,615,819 | CH-025; FR-004 |
| S19 | UI/CallConsole.tsx:24–69,71–99,101–136; UI/AccountPage.tsx:8–12,24–47 | UI-029/UI-035; FR-004/010/028 |
| S20 | solutions/telegram/worker.py:675,695; solutions/whatsapp/registry.go:53,84; solutions/max/service.py:881,913; solutions/connectors/contracts/openapi.json:232,341,567,717,846,965,1083,1219,1356,1475,1604,1743,1845,2898 | CH-001/002; FR-004/028 |
| S21 | UI/ConversationTimeline.tsx:11–26; UI/useMessageReads.ts:7–50; UI/App.tsx:78–81,229 | Supporting UI-018; FR-006 |
| S22 | UI/VoiceMessage.tsx:11–36; UI/GroupComposer.tsx:55–59,64–66 | Supporting UI-022/023; FR-006 |

Absence findings cite audit §3 and the adapter surface; no nonexistent code line is invented. Source pointers preserve the audit's evidence, not a fresh source inspection.

## Common access and outcome rules

All profiles require active tenant membership, role operation, account binding and current resource ACL. Conversation operations additionally apply history/session/send policy. Calls/outbound sends require selected composer account/conversation and own active responsibility session. Capability true does not grant access; platform administrator has no implicit tenant-content access.

Standalone/full-cabinet iframe/dialog iframe use the same domain rules. Full iframe requires its own purpose/route allowlist; dialog iframe additionally requires current dialog scope/revision and cannot use global account diagnostics. Exact transport binding waits for D05. Late responses/pages after account/tenant/scope change cannot update the new context.

Command accepted/HTTP2xx differs from native send accepted. Native acceptance requires provider response or exact account-local peer/message evidence; MAX may use an unambiguous own echo. Ambiguous echo/timeout remain unknown. Durable send key/fingerprint and by-key reconciliation survive restart; never invent a fresh key or replay blindly.

Accepted is not delivered. TG direct recipient read is not delivery. WA delivered/read/read-self normalize to the existing delivered fact without inventing recipient-read capability. MAX delivered/read are not promised. Local exact visible-inbound read with own session is separate from provider receipt semantics.

Prepared/claim does not dial. Signaling accepted and media_ready do not establish native active; native readiness/accept evidence is needed, and actual duplex audio remains a separate observation. Unknown dial/answer never auto-replays. Any MAX unknown reservation fences subsequent dial until evidenced terminal completion; stable device UUID/reservations cannot be reset to make a check pass.

## Profiles: per-row conditions, evidence and downstream owner

044=MB4-044 normalization; 055=MB4-055 connectivity; 057=MB4-057 acceptance. Each row plus its profile is the complete evidence specification. Both fixture and live layers are currently **NOT RUN**.

| Profile | Preconditions; UI/error/recovery | Planned fixture/contract scenario | Planned live scenario and gate | Owner |
|---|---|---|---|---|
| A | Scoped admin/account; bound registry; secrets/QR not logged; readiness distinct from connected | Auth/expiry/2FA/stop; late response isolation; foreign UUID; no new QR from GET; WA existing-session recovery retained | Explicit safe auth/QR account authorization; provider-specific connect/recovery evidence | 044/055/057 |
| Q | Permitted account/address lookup; resolve does not require responsibility ownership and never claims/sends; first send separately requires S | Phone/username allowed/unsupported; not-found; wrong tenant/account; resolve no side effect | Explicit controlled address authorization; resolve separately from native first send | 044/057 |
| I | Allowed projection; sender distinct from conversation; unsupported/protected placeholder; pending media preserves text | D/G/C envelopes; own echo; opaque IDs/dedup; all types/privacy; schema failure cannot unsafe ACK | Authorized controlled sender/content; actual projection and bytes; no DTO-only proof | 044/057 |
| S | Own session/selected account/send policy; limits before I/O; pending/accepted/unknown visible | Text/byte boundaries; one attachment/caption; fingerprint/by-key/restart; revoke; late response | Explicit allowed recipient; native acceptance separately from delivery; voice semantics/codec | 044/057 |
| R | Source-qualified labels; local read only visible inbound/own session/foreground/no modal, batch100/debounce200ms; no fake checkmarks | Direct/non-direct variants; duplicate/late read-self and missing/null/false flags | Controlled peer delivery/read evidence per message; absence stays unverified | 044/057 |
| H | Permitted timeline/admin diagnostics; partial/cutoff label; refresh not archive import | Bound counts/exact-ms cutoff; replay; HistorySync POST; cursor/ACK | Authorized bounded dataset reconciliation; no unbounded archive promise | 044/057 |
| V | Private direct peer; ACL before/after await; no cross-tenant cache | Type/size/DNS/cache/epoch and unsupported fixtures | Controlled own-account avatar; explicit placeholder on unavailable | 044/055/057 |
| T | Separate resource; TTL/tombstone/revoke dominate cache; no message/session/unread | Text/image/video; audio negative; expiry/replay/late fetch/author proof | Explicit controlled story producer and actual live expiry; no historic import | 044/057 |
| Y | Admin discovery; membership/child can_open; parent never grants access | Unknown/empty/error; lazy expand/discover/refresh/open; missing parent/filter/stale context | Controlled group/community membership; no arbitrary joins | 044/057 |
| C | Own direct session; independent direction; secure microphone/parent permission; media_ready/fresh lease | Prepare no dial; busy/parallel start; answer/reject/mute/hangup; deadlines/revoke; ticket/Origin; native readiness; unknown fence | Explicit controlled peer/direction; native active plus actual duplex audio; separate authorization | 044/055/057 |
| J | Accessible timeline; service journal separate from call control/reservations | Revision/event atomicity; immutable identity; restart interrupted/process_restart/duration=null | Controlled TG start/end correlated to timeline; no inherited WA/MAX history | 044/057 |
| N | Network/native readiness distinct from capability; diagnostic refresh no side effects | Namespace/DNS/epoch/stale/ABI faults; call failure does not disable messages; secrets hidden | Approved provider-specific runtime/network and native ABI verification | 055/057 |
| M | Privileged owned-conversation proof; bounded repair; no arbitrary peer lookup | 20 conversations/100 media IDs;8KiB/15s source limits; deny foreign IDs; cutoff/epoch | Separate controlled repair authorization; no live maintenance here | 044/057 |
| D | Scoped admin; sanitized fields/pagination; no foreign counts/metadata/secrets | Missing/false/unknown; delivery/read/start/avatar/stories/hierarchy/history; level/operation/direction/outcome/code/HTTP; refresh/switch | Explicit safe provider context; permitted facts only; old incomplete facts remain partial | 044/057 |

False rows require negative assertions, not prohibited live actions. Unknown requires evidence before transition. A future attempted run missing credentials/runtime/provider connectivity records blocked_external with cause; this does not become PASS or false.

## Directed capability matrix

| Row | Provider / operation / kinds | Direction | Static value / legacy | Reason / evidence | Profile |
|---|---|---|---|---|---|
| CAP-001 | TG: auth QR start/refresh; A | n/a | true; L-TG | api_id/api_hash; QR; optional password2FA; S01 | A |
| CAP-002 | WA: auth QR start/refresh; A | n/a | true; L-WA | pairing QR; per-account expiry/state; S01 | A |
| CAP-003 | MAX: auth QR start/refresh; A | n/a | true; L-MAX | QR180s;2FA<=3 attempts; password wait<=300s; stop; S01 | A |
| CAP-004 | TG: submit auth credentials; A | n/a | true; L-TG | provider password path; S01 | A |
| CAP-005 | WA: submit auth credentials; A | n/a | false; L-WA | submit credentials not implemented; S01 | A |
| CAP-006 | MAX: submit auth credentials; A | n/a | true; L-MAX | provider password/terminal flow; S01 | A |
| CAP-007 | TG: saved-session recovery; A | n/a | true; L-TG | Telethon catch_up/sequential updates, bounded history; S02 | A |
| CAP-008 | WA: saved-session recovery; A | n/a | true; L-WA | SQLite device; GET recovers saved device, never new QR; S02 | A |
| CAP-009 | MAX: saved-session recovery; A | n/a | true; L-MAX | account.db; durable stopped; non-stopped auto-start; single reconnect; S02 | A |
| CAP-010 | TG: resolve phone; start-direct capability; D | outbound | true; L-TG | E.164; resolve does not send/claim session; S03 | Q |
| CAP-011 | WA: resolve phone; start-direct capability; D | outbound | true; L-WA | IsOnWhatsApp to JID; no fabricated contact; S03 | Q |
| CAP-012 | MAX: resolve phone; start-direct capability; D | outbound | true; L-MAX | search_by_phone; chat ID distinct from peer; S03 | Q |
| CAP-013 | TG: resolve username; D | outbound | true; L-TG | username path; S03 | Q |
| CAP-014 | WA: resolve username; D | outbound | false; L-WA | phone-only baseline; S03 | Q |
| CAP-015 | MAX: resolve username; D | outbound | false; L-MAX | phone-only baseline; S03 | Q |
| CAP-016 | TG: identity and inbound text/echo; D/G/C | inbound | true; L-TG | marked signed IDs as strings; User/Chat/Channel entity proof; S05 | I |
| CAP-017 | WA: identity and inbound text/echo; D/G | inbound | true; L-WA | PN/LID reciprocal account-local alias proof; @g.us; own echo not new contact; S05 | I |
| CAP-018 | WA: channel envelope; C | inbound | unknown; L-WA | channel delivery/type not established by audit; parser true cannot establish envelope; S05 | I |
| CAP-019 | MAX: identity and inbound text/echo; D/G/C | inbound | true; L-MAX | DIALOG/CHAT/CHANNEL; sender separate; XOR only cached DIALOG; S05 | I |
| CAP-020 | TG: plain text send; D | outbound | true; L-TG | 4096 Unicode chars; no Markdown; S04 | S |
| CAP-021 | WA: plain text send; D | outbound | true; L-WA | 65536 runes; native text; S04 | S |
| CAP-022 | MAX: plain text send; D | outbound | true; L-MAX | 4096 chars; no Markdown; S04 | S |
| CAP-023 | TG: plain text send non-direct; G/C | outbound | unknown; L-TG | exact per-kind admission not established; preserve send path pending source/fixture evidence; S04 | S |
| CAP-024 | WA: plain text send non-direct; G/C | outbound | unknown; L-WA | exact per-kind admission not established; preserve send path pending source/fixture evidence; S04 | S |
| CAP-025 | MAX: plain text send non-direct; G/C | outbound | unknown; L-MAX | exact per-kind admission not established; preserve send path pending source/fixture evidence; S04 | S |
| CAP-026 | TG: document send; D | outbound | true; L-TG | one document<=50MiB; decoded size; caption/text; S04 | S |
| CAP-027 | WA: document send; D | outbound | true; L-WA | one document<=50MiB; decoded size; caption/text; S04 | S |
| CAP-028 | MAX: document send; D | outbound | true; L-MAX | one document<=50MiB; decoded size; caption/text; S04 | S |
| CAP-029 | TG: voice send; D | outbound | true; L-TG | audio/ogg<=20MiB; voice_note=True; S04 | S |
| CAP-030 | WA: voice send; D | outbound | true; L-WA | audio/ogg<=16MiB; MediaAudio/PTT; S04 | S |
| CAP-031 | MAX: voice send; D | outbound | true; L-MAX | audio/ogg<=20MiB; PyMax Voice; S04 | S |
| CAP-032 | TG: document send non-direct; G/C | outbound | unknown; L-TG | exact G/C admission must be evidenced before parity; direct support not copied blindly; S04 | S |
| CAP-033 | WA: document send non-direct; G/C | outbound | unknown; L-WA | exact G/C admission must be evidenced before parity; direct support not copied blindly; S04 | S |
| CAP-034 | MAX: document send non-direct; G/C | outbound | unknown; L-MAX | exact G/C admission must be evidenced before parity; direct support not copied blindly; S04 | S |
| CAP-035 | TG: voice send non-direct; G/C | outbound | unknown; L-TG | exact G/C admission must be evidenced before parity; direct support not copied blindly; S04 | S |
| CAP-036 | WA: voice send non-direct; G/C | outbound | unknown; L-WA | exact G/C admission must be evidenced before parity; direct support not copied blindly; S04 | S |
| CAP-037 | MAX: voice send non-direct; G/C | outbound | unknown; L-MAX | exact G/C admission must be evidenced before parity; direct support not copied blindly; S04 | S |
| CAP-038 | TG: document receive; D/G/C | inbound | true; L-TG | Document path; S05 | I |
| CAP-039 | WA: document receive; D/G | inbound | true; L-WA | document/caption; S05 | I |
| CAP-040 | MAX: document receive; D/G/C | inbound | true; L-MAX | durable media job/caption; S05 | I |
| CAP-041 | TG: native voice receive; D/G/C | inbound | true; L-TG | Document voice attribute; S05 | I |
| CAP-042 | WA: native voice receive; D/G | inbound | true; L-WA | native PTT; S05 | I |
| CAP-043 | MAX: native voice receive; D/G/C | inbound | unknown; L-MAX | AUDIO cannot distinguish music/voice; generic audio retained; S05 | I |
| CAP-044 | TG: audio receive; D/G/C | inbound | unknown; L-TG | dedicated non-voice projection not established; document retained; S05 | I |
| CAP-045 | WA: audio receive; D/G | inbound | true; L-WA | audio/native PTT; S05 | I |
| CAP-046 | MAX: audio receive; D/G/C | inbound | true; L-MAX | generic AUDIO; S05 | I |
| CAP-047 | TG: image/photo receive; D/G/C | inbound | false; L-TG | photo without Document=unsupported_type; document image file retained; S05 | I |
| CAP-048 | WA: image/photo receive; D/G | inbound | true; L-WA | image/caption; S05 | I |
| CAP-049 | MAX: image/photo receive; D/G/C | inbound | true; L-MAX | image/caption; S05 | I |
| CAP-050 | TG: video receive; D/G/C | inbound | unknown; L-TG | dedicated projection not established; document-backed file retained; S05 | I |
| CAP-051 | WA: video receive; D/G | inbound | true; L-WA | video/caption; S05 | I |
| CAP-052 | MAX: video receive; D/G/C | inbound | true; L-MAX | video/caption; S05 | I |
| CAP-053 | TG: sticker receive; D/G/C | inbound | true; L-TG | document PNG/WebP/WebM/TGS; unsupported MIME explicit; S05 | I |
| CAP-054 | WA: sticker receive; D/G | inbound | true; L-WA | PNG/WebP/WebM/TGS/WAS; WAS native Lottie provenance only; S05 | I |
| CAP-055 | MAX: sticker receive; D/G/C | inbound | true; L-MAX | PNG/WebP/WebM/TGS; bounded gzip/JSON; S05 | I |
| CAP-056 | TG: poll receive; D/G/C | inbound | false; L-TG | dedicated normalization absent; S05 | I |
| CAP-057 | WA: poll receive; D/G | inbound | true; L-WA | original poll creation read-only; S05 | I |
| CAP-058 | MAX: poll receive; D/G/C | inbound | true; L-MAX | read-only poll; S05 | I |
| CAP-059 | TG: contacts receive; D/G/C | inbound | false; L-TG | dedicated normalization absent; S05 | I |
| CAP-060 | WA: contacts receive; D/G | inbound | true; L-WA | vCard/text; no contact import; S05 | I |
| CAP-061 | MAX: contacts receive; D/G/C | inbound | true; L-MAX | display_name/synthetic FN vCard; no contact import; S05 | I |
| CAP-062 | TG: static location receive; D/G/C | inbound | false; L-TG | dedicated normalization absent; S05 | I |
| CAP-063 | WA: static location receive; D/G | inbound | true; L-WA | static location safe fallback; S05 | I |
| CAP-064 | MAX: static location receive; D/G/C | inbound | unknown; L-MAX | not evidenced; S05 | I |
| CAP-065 | TG: live location receive; D/G/C | inbound | false; L-TG | dedicated normalization absent; S05 | I |
| CAP-066 | WA: live location receive; D/G | inbound | false; L-WA | unsupported live location; S05 | I |
| CAP-067 | MAX: live location receive; D/G/C | inbound | unknown; L-MAX | not evidenced; S05 | I |
| CAP-068 | TG: image editor; D/G/C | outbound | false; L-TG | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-069 | TG: video editor; D/G/C | outbound | false; L-TG | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-070 | TG: sticker editor; D/G/C | outbound | false; L-TG | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-071 | TG: poll editor/vote; D/G/C | outbound | false; L-TG | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-072 | TG: contact editor; D/G/C | outbound | false; L-TG | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-073 | TG: location editor; D/G/C | outbound | false; L-TG | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-074 | WA: image editor; D/G/C | outbound | false; L-WA | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-075 | WA: video editor; D/G/C | outbound | false; L-WA | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-076 | WA: sticker editor; D/G/C | outbound | false; L-WA | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-077 | WA: poll editor/vote; D/G/C | outbound | false; L-WA | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-078 | WA: contact editor; D/G/C | outbound | false; L-WA | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-079 | WA: location editor; D/G/C | outbound | false; L-WA | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-080 | MAX: image editor; D/G/C | outbound | false; L-MAX | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-081 | MAX: video editor; D/G/C | outbound | false; L-MAX | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-082 | MAX: sticker editor; D/G/C | outbound | false; L-MAX | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-083 | MAX: poll editor/vote; D/G/C | outbound | false; L-MAX | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-084 | MAX: contact editor; D/G/C | outbound | false; L-MAX | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-085 | MAX: location editor; D/G/C | outbound | false; L-MAX | dedicated outgoing editor/endpoint absent; files may use document; inbound rendering is not editor; S04/S05 | S |
| CAP-086 | TG: native delivery fact; D | inbound | false; L-TG | legacy delivery=false; accepted/read never relabeled delivery; S07 | R |
| CAP-087 | WA: native delivery fact; D | inbound | true; L-WA | delivered/read/read-self normalize to delivered; S07 | R |
| CAP-088 | MAX: native delivery fact; D | inbound | false; L-MAX | legacy delivery=false; S07 | R |
| CAP-089 | TG: native recipient-read fact; D | inbound | true; L-TG | outgoing-direct UpdateReadHistoryOutbox to read; delivery false; S07 | R |
| CAP-090 | WA: native recipient-read fact; D | inbound | false; L-WA | legacy read=false; read/read-self normalize to delivered; S07 | R |
| CAP-091 | MAX: native recipient-read fact; D | inbound | false; L-MAX | legacy read=false; S07 | R |
| CAP-092 | TG: native receipt non-direct; G/C | inbound | unknown; L-TG | direct read cannot establish G/C receipt semantics; S07 | R |
| CAP-093 | WA: native receipt non-direct; G/C | inbound | unknown; L-WA | exact G/C receipt semantics not established by audit summary; S07 | R |
| CAP-094 | MAX: native delivered/read non-direct; G/C | inbound | false; L-MAX | legacy delivery=false/read=false; no receipt promise; S07 | R |
| CAP-095 | TG: bounded history/recovery; A | n/a | true; L-TG | <=100 dialogs x100 messages; offset_id=0; always partial; S06 | H |
| CAP-096 | WA: bounded history/recovery; A | n/a | true; L-WA | received SDK HistorySync only; POST no fresh fetch; S06 | H |
| CAP-097 | MAX: bounded history/recovery; A | n/a | true; L-MAX | <=100 recent chats x backward100; partial; immutable first_connected_at; S06 | H |
| CAP-098 | TG: unbounded/pre-connect archive import; D/G/C | inbound | false; L-TG | not baseline; migration of already stored V3 history remains mandatory and separate; S06 | H |
| CAP-099 | WA: unbounded/pre-connect archive import; D/G/C | inbound | false; L-WA | not baseline; migration of already stored V3 history remains mandatory and separate; S06 | H |
| CAP-100 | MAX: unbounded/pre-connect archive import; D/G/C | inbound | false; L-MAX | not baseline; migration of already stored V3 history remains mandatory and separate; S06 | H |
| CAP-101 | TG: private direct avatar read; D | inbound | false; L-TG | dedicated endpoint absent; S08 | V |
| CAP-102 | WA: private direct avatar read; D | inbound | true; L-WA | PN/LID JPEG/PNG<=2MiB;<=4096 dimensions/4MP; epoch recheck; S08 | V |
| CAP-103 | MAX: private direct avatar read; D | inbound | true; L-MAX | cached direct peer JPEG/PNG<=2MiB;30s/100 cache; signature check not WA decode validation; S08 | V |
| CAP-104 | TG: group/channel avatar read; G/C | inbound | unknown; L-TG | direct avatar evidence not extended to G/C; S08 | V |
| CAP-105 | WA: group/channel avatar read; G/C | inbound | unknown; L-WA | direct avatar evidence not extended to G/C; S08 | V |
| CAP-106 | MAX: group/channel avatar read; G/C | inbound | unknown; L-MAX | direct avatar evidence not extended to G/C; S08 | V |
| CAP-107 | TG: community hierarchy discovery/open; G/C | n/a | unknown; L-TG | group/channel type not hierarchy evidence; S09 | Y |
| CAP-108 | WA: community hierarchy discovery/open; G/C | n/a | true; L-WA | group metadata/community links; membership proof; child can_open; S09 | Y |
| CAP-109 | MAX: community hierarchy discovery/open; G/C | n/a | unknown; L-MAX | hierarchy not evidenced; S09 | Y |
| CAP-110 | TG: story text receive; A | inbound | false; L-TG | flow absent; S10 | T |
| CAP-111 | WA: story text receive; A | inbound | true; L-WA | live status@broadcast;<=24h; separate stream/tombstones; S10 | T |
| CAP-112 | MAX: story text receive; A | inbound | unknown; L-MAX | legacy stories=null; flow not found; S10 | T |
| CAP-113 | TG: story image receive; A | inbound | false; L-TG | flow absent; S10 | T |
| CAP-114 | WA: story image receive; A | inbound | true; L-WA | live status@broadcast;<=24h; separate stream/tombstones; S10 | T |
| CAP-115 | MAX: story image receive; A | inbound | unknown; L-MAX | legacy stories=null; flow not found; S10 | T |
| CAP-116 | TG: story video receive; A | inbound | false; L-TG | flow absent; S10 | T |
| CAP-117 | WA: story video receive; A | inbound | true; L-WA | live status@broadcast;<=24h; separate stream/tombstones; S10 | T |
| CAP-118 | MAX: story video receive; A | inbound | unknown; L-MAX | legacy stories=null; flow not found; S10 | T |
| CAP-119 | TG: story audio receive; A | inbound | false; L-TG | flow absent; S10 | T |
| CAP-120 | WA: story audio receive; A | inbound | false; L-WA | audio unsupported; S10 | T |
| CAP-121 | MAX: story audio receive; A | inbound | unknown; L-MAX | stories=null; no audio path evidenced; S10 | T |
| CAP-122 | TG: story publish; A | outbound | false; L-TG | no outgoing story flow; S10 | T |
| CAP-123 | WA: story publish; A | outbound | false; L-WA | incoming stories do not establish publish editor; S10 | T |
| CAP-124 | MAX: story publish; A | outbound | unknown; L-MAX | stories=null; no publish path evidenced; S10 | T |
| CAP-125 | TG: personal audio call; D | incoming | true; L-TG | PyTgCalls/NTgCalls; live E2E NOT RUN; S11/S12 | C |
| CAP-126 | WA: personal audio call; D | incoming | true; L-WA | meowcaller; native accept/RTP and raw-hook ABI; S11/S12 | C |
| CAP-127 | MAX: personal audio call; D | incoming | true; L-MAX | maxion.calls incoming; constrained signaling/native audio; S11/S12 | C |
| CAP-128 | TG: group/channel audio call; G/C | incoming | false; L-TG | personal real-direct audio only; S11 | C |
| CAP-129 | WA: group/channel audio call; G/C | incoming | false; L-WA | personal real-direct audio only; S11 | C |
| CAP-130 | MAX: group/channel audio call; G/C | incoming | false; L-MAX | personal real-direct audio only; S11 | C |
| CAP-131 | TG: video call; D/G/C | incoming | false; L-TG | video not supported/claimed by V3 audio baseline; S11 | C |
| CAP-132 | WA: video call; D/G/C | incoming | false; L-WA | video not supported/claimed by V3 audio baseline; S11 | C |
| CAP-133 | MAX: video call; D/G/C | incoming | false; L-MAX | video not supported/claimed by V3 audio baseline; S11 | C |
| CAP-134 | TG: personal audio call; D | outgoing | true; L-TG | PyTgCalls/NTgCalls; live E2E NOT RUN; S11/S12 | C |
| CAP-135 | WA: personal audio call; D | outgoing | true; L-WA | meowcaller; native accept/RTP and raw-hook ABI; S11/S12 | C |
| CAP-136 | MAX: personal audio call; D | outgoing | true; L-MAX | source-derived WebMAX outgoing; stable device UUID; unknown ledger; S11/S12 | C |
| CAP-137 | TG: group/channel audio call; G/C | outgoing | false; L-TG | personal real-direct audio only; S11 | C |
| CAP-138 | WA: group/channel audio call; G/C | outgoing | false; L-WA | personal real-direct audio only; S11 | C |
| CAP-139 | MAX: group/channel audio call; G/C | outgoing | false; L-MAX | personal real-direct audio only; S11 | C |
| CAP-140 | TG: video call; D/G/C | outgoing | false; L-TG | video not supported/claimed by V3 audio baseline; S11 | C |
| CAP-141 | WA: video call; D/G/C | outgoing | false; L-WA | video not supported/claimed by V3 audio baseline; S11 | C |
| CAP-142 | MAX: video call; D/G/C | outgoing | false; L-MAX | video not supported/claimed by V3 audio baseline; S11 | C |
| CAP-143 | TG: durable call service history; D | n/a | true; L-TG | start/end revisions/evidence; restart interrupted duration=null; S13/S11 | J |
| CAP-144 | WA: durable call service history; D | n/a | false; L-WA | no TG-equivalent journal; durable reservations retained; S13/S11 | J |
| CAP-145 | MAX: durable call service history; D | n/a | false; L-MAX | no TG-equivalent journal; uncertainty reservations retained; S13/S11 | J |
| CAP-146 | TG: send ledger/by-key/unknown; A | n/a | true; L-TG | key/fingerprint before native send; S14 | S |
| CAP-147 | WA: send ledger/by-key/unknown; A | n/a | true; L-WA | deterministic native ID; exact peer/message acceptance; S14 | S |
| CAP-148 | MAX: send ledger/by-key/unknown; A | n/a | true; L-MAX | unknown after upload before MSG_SEND; CID; native/unambiguous own echo; S14 | S |
| CAP-149 | TG: durable events/checkpoint/ACK; A | n/a | true; L-TG | issued random checkpoint;batch100; transaction before ACK; S15 | I |
| CAP-150 | WA: durable events/checkpoint/ACK; A | n/a | true; L-WA | journal message:peer:id; descriptors durable; S15 | I |
| CAP-151 | MAX: durable events/checkpoint/ACK; A | n/a | true; L-MAX | account-hash/numeric cursor is not authorization; S15 | I |
| CAP-152 | TG: network/native readiness; A | n/a | true; L-TG | independent TG tunnel; native ABI/SDK seams; S17/S11/S02 | N |
| CAP-153 | WA: network/native readiness; A | n/a | true; L-WA | single reconnect; calls raw-hook failure does not disable messages; S17/S11/S02 | N |
| CAP-154 | MAX: network/native readiness; A | n/a | true; L-MAX | separate namespace/firewall/DNS;<=15s status/netns match; SDK pre-exec gate; S17/S11/S02 | N |
| CAP-155 | TG: privileged metadata/media repair; A | n/a | true; L-TG | owned-conversation proof; bounded maintenance, not arbitrary peer lookup; S18 | M |
| CAP-156 | WA: media privacy/control fences; D/G | inbound | true; L-WA | view-once/ephemeral/control not ordinary bubbles; non-expiring recovery tombstones; legacy voice descriptors; S16 | I |
| CAP-157 | MAX: media jobs/privacy/cutoff; D/G/C | inbound | true; L-MAX | descriptor/job before ACK; exact provenance; epoch/revoke/cutoff at cache; allowlisted HTTPS bytes only; pending keeps text; S16 | I |
| CAP-158 | TG: admin diagnostics/capabilities; A | n/a | true; L-TG | admin projection not access grant; partial old facts not import; S19/S20 | D |
| CAP-159 | WA: admin diagnostics/capabilities; A | n/a | true; L-WA | admin projection not access grant; partial old facts not import; S19/S20 | D |
| CAP-160 | MAX: admin diagnostics/capabilities; A | n/a | true; L-MAX | admin projection not access grant; partial old facts not import; S19/S20 | D |
| CAP-161 | TG: registry/account binding; A | n/a | true; L-TG | service credential+company/account; foreign/unknown404; register only auth/start with can_register_accounts; S20 | A |
| CAP-162 | WA: registry/account binding; A | n/a | true; L-WA | service credential+company/account; foreign/unknown404; register only auth/start with can_register_accounts; S20 | A |
| CAP-163 | MAX: registry/account binding; A | n/a | true; L-MAX | service credential+company/account; foreign/unknown404; register only auth/start with can_register_accounts; S20 | A |
| CAP-164 | TG: local visible-inbound read; D/G/C | n/a | true; not provider receipt | application read distinct from native recipient read; visibility/own-session/foreground checks; S21 | R |
| CAP-165 | WA: local visible-inbound read; D/G/C | n/a | true; not provider receipt | application read distinct from native recipient read; visibility/own-session/foreground checks; S21 | R |
| CAP-166 | MAX: local visible-inbound read; D/G/C | n/a | true; not provider receipt | application read distinct from native recipient read; visibility/own-session/foreground checks; S21 | R |

## Media and call constraints inherited from V3

Browser voice recording supports record/stop/preview/cancel/send with secure context, microphone permission and explained codec errors; <=10 minutes/20 MiB browser bound is further limited by provider (WA16 MiB). Tracks and Blob URLs are released and retry preserves the recording key (S22). Document effective size is min(provider,50 MiB); one attachment, MIME validation and subject/generation binding are preserved. Incoming rich content does not create outgoing editors.

WA media bounds are audio/voice16 MiB, other media50 MiB; compressed TGS64 KiB and WAS1 MiB. WAS requires native Lottie provenance. MAX media jobs are durable before ACK, retry at most8 with min(300,2**attempts) pause; offline/stale work does not consume that source budget, and one failed attachment must not erase text. MAX URL refresh requires exact prior message proof, HTTPS allowlisted provider hosts, public DNS and no redirects; bytes remain private (S16).

Call transport details remain subject to finalized D05. Source evidence to preserve: browser PCM16LE mono16kHz,1920bytes/60ms, queue<=5; auth frame<=1024bytes within3s; one-use random ticket32bytes/hash-only/30s; lease15s; prepared/ringing/connecting deadlines45s independent of heartbeat; HMAC exact encoded claims max10s; exact Origin, generation and backend forward-auth. Browser TLS/audio in memory is not browser-to-browser E2E. TG converts six320byte/10ms blocks; WA uses float32/MLOW/native accept+RTP; MAX converts to48kHz/20ms and restricts incoming WSS signaling. Native acceptance and real duplex require independent tests (S11/S12).

## Residual evidence gaps and no-drop rules

1. Exact accepted D12/D05 revisions/hashes remain unconsumed. Upstream agents report prepared files; this does not authorize D08 acceptance. D12 must settle historical MAX incoming-only prose; current-code outgoing remains preserved here. D05 must settle transport/proxy/session binding.
2. Non-direct outbound text/document/voice unknown rows are mandatory MB4-044/057 investigation items. Inspect bounded original send paths/fixtures before disabling any evidenced behavior. Unknown is not an approved scope removal or permission to claim full parity.
3. TG generic audio/video projection is not fully established by summary; document-backed content remains preserved. TG plain photo is explicitly unsupported_type. MAX AUDIO does not establish voice classification. WA channel envelope and TG/MAX hierarchy remain unverified.
4. Future exact legacy payload fixtures must record raw true/false/null/missing independently of normalization. WA incomplete flags cannot erase code-backed features. Runtime incompatibility limits readiness of the affected operation/direction; it does not silently remove preservation obligations or disable unrelated messaging.
5. No downgrade to bot/business APIs, incoming-only MAX, JSON-only binary media or generic unsupported UI to avoid implementation. All limits are V3 application limits, not current provider-network maxima. A removed true feature needs an explicit owner exception naming loss, reason and downstream impact; none is granted.

## UI-029 and UI-035 traceability

### UI-029

Индивидуальные voice calls WA/MAX/Telegram, входящий answer/reject и исходящий start; код | UI/CallConsole.tsx:71–99,103–136 | Кнопка относится к выбранному composer account; capability incoming/outgoing проверяются отдельно; только direct chat и своя сессия; неподдерживаемость объясняется tooltip. Наличие UI не доказывает live provider E2E.

Evidence: personal calls both directions, group/video negatives, C profile, S11/S12/S19, FR-010. Test own/foreign/absent/closed responsibility and group/channel in standalone/full/dialog iframe, including server denial independently of UI. Tooltip distinguishes unsupported, unknown, access denial and temporary native/network unavailability without leaking another tenant. Composer selection, not aggregated contact channels, determines capability.

### UI-035

Admin account diagnostics и capability матрица; код | UI/AccountPage.tsx:8–12,24–47 | Доступны delivery/read/start/avatar/stories/hierarchy/history и журнал с уровнем, operation/direction/outcome/code/HTTP, refresh+pagination; старые неполные факты не объявляются импортом.

Evidence: R/H/V/T/Y/D profiles, S03/S06–10/S19, FR-004/006/009/028. Show tri-state/direction/reason and readiness separately; preserve sanitized journal fields, refresh and pagination. Never expose service tokens, QR, API hash, session files, tickets, protected URLs, message bodies, foreign identifiers/counts. Old facts remain partial; refresh is not history import/live proof. Dialog iframe gets no global diagnostics.

## Cross-cutting cases — planned, NOT RUN

| Case | Expected outcome | Required evidence |
|---|---|---|
| V01 each true row | Preserved allowed operation/content for exact provider/kind/direction | Per-row fixture and authorized live evidence separately |
| V02 missing/null/false | Missing differs from false; MAX story null unknown; WA missing flags do not erase features; TG opposite direction never inferred | Raw synthetic payload, normalized view and reason |
| V03 switch during refresh/pagination | Late result cannot change new tenant/account/scope or leak counts/data/side effects | Delayed responses and server/browser context assertions |
| V04 stale/outage/timeout | Capability retained; readiness unavailable/unknown; mutation safely denied; refresh never auth/send/dial | Native/network failure fixture and exact layer |
| V05 revoke/lease loss | Microphone/media cleanup; no late resurrection; server generation/scope fence | API/browser/provider-double trace, live cleanup separately |
| V06 parallel starts | At most one active native call/account; second busy; other accounts isolated | Barrier fixture and durable reservation proof |
| V07 lost result/restart | Unknown not success; no autodial/resend/answer; same-key reconciliation; MAX unknown fences dial and device UUID retained | Fault before/after side effect with fake provider first |
| V08 prepared/native active/audio | Prepare no dial; media_ready not active; native readiness/accept not audible-duplex proof | Native adapter tests and separately authorized duplex observation |
| V09 receipt/echo race | Accepted/delivered/recipient-read/local-read separate; monotonic source facts; ambiguous echo no resend | TG direct-read, WA read-self, MAX missing-receipt fixtures |
| V10 history/media/privacy | Cutoff/TTL immutable; no protected recovery; pending preserves text; durable transaction before ACK | Boundary/crash/replay fixtures; controlled dataset live separately |
| V11 diagnostics scope | Scoped admin only; forbidden tenants/role/dialog iframe reveal no facts/counts | API negatives and standalone/full/dialog browser scenarios |
| V12 native unavailable | Affected operation blocked, no fake provider PASS/permanent false or unrelated feature loss | Exact failing layer, affected rows, blocker and retest condition |

No Make target is invented. Runtime harness depends on MB4-021 after POSIX MB4-015; node/npm/pnpm/browser/DB execute only in approved project Docker/Make on local. Future runs record exact command, provider/kind/direction, baseline, environment without secrets, actual artifact path and PASS/FAIL/SKIP/blocked_external for the tested layer. NOT RUN remains until execution; SKIP needs a reason and is not PASS.

## Independent gates

| Gate | Current state | Closure evidence |
|---|---|---|
| Document preparation | Prepared; only document checks | Completeness/links/traceability and exact hashes |
| D08 acceptance | Waiting MB4-002/007 | Final D12/D05 consumed by hash; discrepancies resolved; honest delegated decision record |
| Build readiness | NOT RUN / not established here | Final decisions, implemented contracts/adapters/runtime packaging and approved local Docker checks |
| Offline/native packaging parity | NOT RUN | Actual row/cross-cutting fixtures/browser/contract/native ABI artifacts |
| Live provider acceptance | NOT RUN; not authorized here | Explicit safe accounts/recipients/actions/environment authorization, native/network readiness and actual per-direction evidence |
| Operational cutover | NOT AUTHORIZED here | Overall parity/security/migration/restore/rollback and explicit operational authorization |

A future external blocker identifies exact provider/direction/prerequisite and permitted retest. Offline PASS cannot close native audio/live delivery; one live direction/provider cannot close another. Any scoped owner exception must record loss/reason/owner/date/authorization reference/consumer impact; none exists.

## Direct consumers

| Task | Input provided | Remaining responsibility |
|---|---|---|
| MB4-012 | Matrix, synthetic contour, distinct live gate | Its own NFR/workload/retention/budgets; no live permission or numerical SLA inferred |
| MB4-044 | Rows, sources, profiles, tri-state/raw/readiness/outcome semantics | Exact reviewed DTO/API; resolve unknown per-kind admission from source; runtime validation and ACL |
| MB4-055 | A/N/C profiles; TG/MAX network separation; stale readiness/reconnect/native limitations | Connectivity and runtime prerequisites without new proxy UI or secret exposure |
| MB4-057 | All CAP rows and V01–V12, independent evidence layers | Actual coverage/results; calls require native/duplex proof; honest blocked/unverified ledger |

Shared registry/status/plan/dashboard changes belong to the coordinator. No new DAG edges, source changes, credentials, services, live effects or later tasks are started here.


## D08-r2 — final delegated technical acceptance

- Current revision: **D08-r2**, 2026-11-09.
- Current status: **Accepted — delegated technical acceptance**; task outcome **completed_with_limitations**.
- Decision maker: supervisor **/root** under the owner's autonomous development mandate; recorded by the MB4-011 executor.
- Acceptance source: same-task message /root → /root/implement_mb4_011: «Прочитал D08-r1 ADR/матрицу и принимаю supervisor направленную tri-state preservation policy: true/false/unknown отдельно от readiness/authority/outcome, без удаления функций, live gate отдельно.» Message ID is unavailable; no individual owner signature is claimed.
- Reviewed D08-r1: ADR SHA256 8072c7275d84344498efc3dcfcf331d19aa8da17cb52b5392fd8a62e8a6455f2; evidence SHA256 a72dd0517b09fa08dc1a68cfd59fbbf7898354c3299a2390ab1b45814f7175a5.
- Supervisor's finalization conditions: consume exact final D12/D05, reconcile listing/acquisition/bound control/MAX cleanup and distinct timers. Those conditions are met below. No claim that r2 was read before it existed.
- This final section supersedes all earlier missing/pending-input, conditional-decision and waiting-acceptance statements. Earlier preparation bytes remain history. Accepted CAP-001–166 remain subject to the specific authoritative clarifications below; CAP-167–187 make their application boundaries explicit. No feature is excluded.
- All fixture/contract/browser/native/runtime/live scenarios remain **NOT RUN**. Document acceptance does not assert a tested implementation or current network capability.

### Exact finalized predecessor pins

The following six hashes were verified before reading both final ADRs and both complete matrices, then verified again immediately before this append. Embedded artifact hashes and delegated acceptance in the result reports match the documents. D12-r4 and D05-r3 are the accepted revisions; earlier draft observations are not acceptance inputs.

| Input | Final revision | SHA256 |
|---|---|---|
| [D12 ADR](../../../decisions/0067-messagebox-parity-decisions.md) | D12-r4 | 9b67c342b46007ae5f0bc0a2eb5b1c709bea3fba87192dd2bf0fbc1afbbe5b08 |
| [D12 evidence](parity-decisions.md) | D12-r4 | 504c8548134572f5359bfa251125f19ddd29296c48b8d01f12b1f8596909a91a |
| [MB4-002 result](../execution-run/results/MB4-002.json) | D12-r4 | b5b8ba7ddfca045bb4cde21e33d63402a575aed18e606086c66821d21d6afa1a |
| [D05 ADR](../../../decisions/0067-messagebox-transport.md) | D05-r3 | 938e58a5e558975ac5b3a6e69ef1cc2f225bca31340b651f034c81593ae3f553 |
| [D05 evidence](transport.md) | D05-r3 | 68fe2f79b07c4e008b08495bfe7827f53d6ab05293d65e7c0c00e9bbdd7d80c4 |
| [MB4-007 result](../execution-run/results/MB4-007.json) | D05-r3 | 7ad3eabeaf1b96c05f4d3cd07eac1707e449fc2fb44b1ea5df914340b1d3503e |

D12 PAR-004 retains MAX incoming/outgoing without live proof; PAR-005–008 retain stored-history migration separately from bounded provider import, TG100×100, WA received SDK HistorySync and MAX100×100 immutable cutoff. D12 supporting receipts agree with this matrix. PAR-012 prevents claiming unobserved rich editors while requiring later discovered evidence to remain preserved. No conflict requires a feature exception.

### Authoritative access, upload and transport clarification

The common phrase “calls require own responsibility” and profile C apply to acquisition/mutations/media, not the entire permitted call list. The C-LIST/C-HINT/C-ACQUIRE/C-CTRL/C-CLEANUP profiles below govern exact operation gates. Capability truth is independent of these application predicates.

| Ref | Final source-backed dependency | Trace |
|---|---|---|
| S23 | D12-r4 ACL-013/014, source solutions/messagebox/service/src/Calls.php:26–42,75–87,108–145,147–200 at source c5148946340d06c9549ea3a539daab723c88fad5; D05-r3 §13 T6 | UI-029; FR-010/028 |
| S24 | D12-r4 ACL-015, source solutions/messagebox/service/src/Api.php:116,140; Store.php:25,30; Groups.php:54–59 at the same SHA; D05-r3 §13 | FR-004/006; supporting resolve |
| S25 | D05-r3 X1–X5 and §§11/13; D12-r4 ACL-001–015 | FR-006/009/010/028 |

These are consumed final source-backed decisions, not a new direct V3 read by MB4-011.

- **Call listing:** authenticate; same-tenant enabled/connected/nondeleted supported candidate account with accessible conversation; exact/alias direct conversation, current dialog ACL and exact embed subject scope. Own responsibility and sendAllowed do not filter the entire list. Read access does not grant call control/media.
- **Hints:** can_claim = no operator AND sendAllowed. mine = exact operator/auth session/auth_kind/scope or the defined recoverable prepared case. Neither hint authorizes a command.
- **Prepare/claim:** own active responsibility and current dialog/generation, replyAccount/sendAllowed, transfer acknowledgement, enabled/connected account. Claim additionally checks assignment/provider generation and operator/auth-session/responsibility compatibility and the source per-direction MAX/TG checks. Prepare/claim never auto-dials.
- **Bound control:** start/answer/reject/hangup/lease require exact operator/auth session/auth_kind/embed revision and current responsibility/generation/assignment/send policy plus operation lifecycle/direction conditions. A read-authorized participant or another session cannot reject/control.
- **MAX cleanup:** readiness loss must not hide the cleanup handle from the exact former bound call-owner session. This is a narrowly preserved cleanup exception; it gives neither new dialing/answering nor another operator's access. Revoked tenant/dialog/scope still blocks unauthorized disclosure/effects.
- **Resolve/profile Q:** current permitted enabled/connected account, baseSendAllowed followed by inherit/selected membership and resolve-kind/start-conversation capabilities; existing subject current ACL. selected-empty denies provider resolve. Resolve neither needs/acquires own responsibility nor sends.
- **Upload versus send:** own-subject/current-generation authorized bounded staging does not require current sendAllowed or connected account. Subsequent send separately checks selected policy, account association, direction/readiness and provider limits. Attached reads/avatar/stories apply their own current ACL/TTL/tombstones; no blanket own-session/send gate is added to them.
- **Assignment/policy:** selected-empty denies send/acquisition for all roles, including admin and transfer reply exception. First send/call after transfer confirms current assignment_version+account_id. Source current/history NULL predicates and permitted initial NULL→group assignment remain those of D12; D08 does not redesign roles or grants.
- **Context replacement:** “tenant switch” cases mean replacement by separately authenticated login/launch under D05's tenant-local identity/one membership, not a new multi-membership feature.
- **D05 transport consumed:** cabinet WSS/Centrifugo; single-dialog JSON polling5s/watchdog20s without global subscription; full iframe only full-purpose principal and authorized channels. Multipart staging/private binary HEAD/Range, JSON call control+private WSS PCM and trusted provider/native leg remain the accepted X1–X5 exceptions. No cookie fallback, bearer URL, arbitrary provider bridge, shared-secret exposure or JSON-only/WebRTC downgrade.
- **Ticket/proxy:** exact tenant/account/call/operator/auth_kind/auth session/scope-access revision/generation/Origin binding; atomic one-use consumption, hash-only storage; gateway strips ticket/untrusted trusted headers before connector forwarding and handshake response. Audio rights remain separate from read-only listing. Effective size limits and authenticated seek/Range survive proxies. These are implementation obligations, not evidence of a working gateway.

### Additional directed application-boundary rows

Values below are application implementation evidence K when true; the inherited fixture/live state is NOT RUN. Legacy is n/a for these authority operations, since provider capability payload cannot grant them.

| Profile | Conditions / UI / recovery | Planned fixture | Planned live and remaining gate | Owner |
|---|---|---|---|---|
| C-LIST | Current permitted direct projection; no own/send list filter; don't reveal other scopes | Non-owner and selected-empty read allowed metadata; foreign tenant/dialog/scope denied | Controlled authorized call projection only after explicit live gate | 044/057 |
| C-HINT | can_claim/mine are hints, never entitlement; current context only | Hint true then authority loss; command still denied; exact session mismatch | Controlled projection and independent denied command after explicit live gate | 044/057 |
| C-ACQUIRE | Own responsibility, full current acquisition predicates; no dial on prepare/claim | Non-owner/selected-empty/old assignment/provider generation denied; concurrent claim | Controlled setup only after explicit account/call authorization | 044/057 |
| C-CTRL | Exact bound identity and fresh lifecycle/direction; unknown reconciles, no replay | Non-owner reject, another tab/session, old scope/lease denied; valid bound direction | Controlled start/answer/reject/hangup with native evidence after live gate | 044/055/057 |
| C-CLEANUP | MAX exact-owner cleanup survives readiness loss; no new control or other-session exposure | Drop readiness; preserve owner cleanup handle; deny other operator and new dial/answer | Controlled fault/cleanup only after explicit live gate; other providers' special exception unverified | 044/055/057 |

| Row | Provider / operation / kinds | Direction | Static value / legacy | Reason / evidence | Profile |
|---|---|---|---|---|---|
| CAP-167 | TG: permitted call listing; D | n/a | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-LIST |
| CAP-168 | WA: permitted call listing; D | n/a | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-LIST |
| CAP-169 | MAX: permitted call listing; D | n/a | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-LIST |
| CAP-170 | TG: call can_claim/mine hints; D | n/a | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-HINT |
| CAP-171 | WA: call can_claim/mine hints; D | n/a | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-HINT |
| CAP-172 | MAX: call can_claim/mine hints; D | n/a | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-HINT |
| CAP-173 | TG: call prepare/claim acquisition; D | n/a | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-ACQUIRE |
| CAP-174 | WA: call prepare/claim acquisition; D | n/a | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-ACQUIRE |
| CAP-175 | MAX: call prepare/claim acquisition; D | n/a | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-ACQUIRE |
| CAP-176 | TG: bound call start; D | outgoing | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-CTRL |
| CAP-177 | WA: bound call start; D | outgoing | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-CTRL |
| CAP-178 | MAX: bound call start; D | outgoing | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-CTRL |
| CAP-179 | TG: bound call answer/reject; D | incoming | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-CTRL |
| CAP-180 | WA: bound call answer/reject; D | incoming | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-CTRL |
| CAP-181 | MAX: bound call answer/reject; D | incoming | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-CTRL |
| CAP-182 | TG: bound call hangup/lease; D | n/a | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-CTRL |
| CAP-183 | WA: bound call hangup/lease; D | n/a | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-CTRL |
| CAP-184 | MAX: bound call hangup/lease; D | n/a | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-CTRL |
| CAP-185 | TG: special readiness-loss cleanup handle; D | n/a | unknown; n/a application authority | MAX-only special readiness-loss exception is not inferred for another provider; ordinary bound cleanup remains preserved; S23 | C-CLEANUP |
| CAP-186 | WA: special readiness-loss cleanup handle; D | n/a | unknown; n/a application authority | MAX-only special readiness-loss exception is not inferred for another provider; ordinary bound cleanup remains preserved; S23 | C-CLEANUP |
| CAP-187 | MAX: special readiness-loss cleanup handle; D | n/a | true; n/a application authority | operation-specific authority from final D12/D05; does not grant broader provider capability; S23 | C-CLEANUP |

### Final race/negative cases and timing distinction

| Case | Expected outcome | Evidence layer now |
|---|---|---|
| V13 listing versus control | Current-ACL non-owner/selected-empty user sees permitted call metadata; cannot acquire/start/answer/reject from that visibility or a hint | Fixture/browser/native/live NOT RUN |
| V14 bound identity | Another tab/auth session or old embed revision cannot reject/hangup/renew/mint ticket even when listing is permitted | Fixture/browser/native/live NOT RUN |
| V15 MAX readiness loss | Exact previous bound owner retains narrowly authorized cleanup handle; other operator and new dial/answer remain denied; unknown reservation still fences | Fixture/browser/native/live NOT RUN |
| V16 upload/resolve/policy | Authorized own-subject staging may succeed while disconnected/selected-empty; subsequent send denied; resolve selected-empty denied without provider effect or session claim | Fixture/browser/native/live NOT RUN |
| V17 independent timers | Old-revision renew cannot extend lease; ticket cannot prolong active authority; stage deadline not renewed by heartbeat; explicit stop plus measured fallback | Fixture/browser/native/live NOT RUN |

Preserve **2s call state polling**, **5s authorized lease renewal cadence**, **15s fallback server lease**, **30s ticket TTL**, **45s stage deadline**, **5s dialog polling** and **20s freshness mask** as distinct mechanisms. Five-second renewal is **not a guaranteed five-second revoke delay**. Revoke fences new operations/consume/renew and requests immediate microphone/socket/connector stop; if connector stop fails, a functioning server lease supplies the 15s fallback measured from last valid renewal. Scheduling, already delivered bytes and external side effects are not retrospectively cancelled. Exact failure timing remains downstream measured evidence; D08 creates no revoke SLA or new TTL.

### Final gate accounting and consumer handoff

| Gate | Final D08-r2 state |
|---|---|
| D12/D05 consumption | Exact D12-r4/D05-r3 documents and reports consumed; six hashes verified |
| D08 technical decision | Accepted delegated technical by supervisor /root; no owner signature or feature exceptions |
| Matrix semantics | 187 directed preservation/application rows; true/false/unknown separate from authority/readiness/outcome; unknown rows remain acceptance obligations |
| Build readiness | NOT RUN / not established by this document; consumers still require their own dependencies and implementation checks |
| Offline/native/provider parity | NOT RUN; no fixture result promoted to live evidence |
| Live acceptance | NOT RUN; explicit controlled accounts/recipients/actions/environment authorization still required |
| Cutover/production operation | Not authorized here; independent operational evidence and owner gate remain |

MB4-012 consumes accepted semantics/test-contour boundaries without numerical NFR invention; MB4-044 consumes the complete matrix and authoritative profile overrides; MB4-055 consumes readiness/cleanup and native/network obligations; MB4-057 expands every applicable row plus V01–V17 into actual evidence. These existing direct consumers may use D08-r2 subject to their own dependencies. No unknown row, failed external prerequisite or difficult function is silently dropped.

This revision is a document-only completion with stated product/live limits. No shared registry/status/dashboard/plan changes, source writes, services, product execution, messages, calls, Git mutation or new tasks were performed.
