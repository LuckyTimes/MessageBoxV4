# Project brief — MessageBox V4+

- Brief status: APPROVED
- Revision: MB4-014-r3; updated: 2026-11-09.
- Authorization: [owner execution request](plans/0067-messagebox-v4/execution-run/brief.md) to perform the development backlog autonomously; routine technical acceptance delegated to supervisor /root. This is approval for scoped development, not a claim of an owner signature on these exact bytes or product/runtime acceptance.
- Active implementation plan: [scoped foundation MB4-014-r3](plans/0067-messagebox-v4/implementation-foundation.md). This current section supersedes historical DRAFT/planning-only text preserved below; old onboarding/bootstrap is not active.
- Exact input revisions, acceptance provenance, memory lease and final file hashes: [MB4-014 execution result](plans/0067-messagebox-v4/execution-run/results/MB4-014.json).

## Owner policy — deferred real connections (2026-11-17)

По прямому указанию владельца проверки, которым нужны реальные подключения к мессенджерам, внешним системам или реальные аккаунты, выполняются позже отдельным этапом. Их отсутствие само по себе не блокирует готовность собственной реализации задачи: фиксировать deferred/unverified, сохранять fixture evidence, точные непроверенные сценарии и ограничения; не заявлять live/native PASS. Это правило не превращает отсутствующий код в реализованный. MB4-048 отмечена done по прямому решению владельца с явно сохранённым пробелом Media story-target participant и неполной original-scope технической приёмкой.

## Goal and users

Rebuild MessageBox V3 according to prog rules while retaining every evidenced capability across Telegram, WhatsApp and MAX. Platform administrators create isolated organization workspaces and their owners; clients provide subordinate user access. Employees use their own organization's permitted dialogue workflows. Implement configurable SDK/API integration and single sign-on, full-platform iframe and separate dialog iframe; a concrete external system will be connected later.

The hypothesis remains that explicit module, organization and permission boundaries can preserve V3 workflows while supporting independent client cabinets. No business metric or deadline has been specified.

## Required scope and invariants

- Full parity is the entire [202-ID traceability register](plans/0067-messagebox-v4/traceability.md), FR-001/FR-025 in the [specification](plans/0067-messagebox-v4/specification.md), and accepted [D12-r4](plans/0067-messagebox-v4/decision-records/parity-decisions.md), including PAR-001–012 and ACL-001–015 without feature exceptions. Unsupported, partial, cutoff, unknown and unverified runtime remain explicit; a document or schema PASS does not prove behavior.
- One platform with isolated cabinets, workspace provisioning, owners and additional accesses. Platform administration does not automatically grant message-content access.
- Access is active organization membership AND role AND current session/dialog permissions AND integration launch scope. Browser claims/URL IDs do not grant authority. Current and historical group rules, selected-empty send denial, revisions, generation, idempotency and revoke fences remain intact.
- Preserve full permitted dialog-iframe actions and authoritative recovery without blind mutation replay. Full-platform iframe has its own authorized purpose; a dialog bearer cannot upgrade into cabinet access.
- Preserve stored V3 history, identifiers, native provider state, command/inbox/outbox/ACK boundaries and reconciliation/rollback meaning. Develop migration tooling, synthetic rehearsals and runbooks; real customer migration/cutover remains separately gated.
- Nest modular monolith, React FSD, Zod contracts and module-owned schemas follow prog and accepted MessageBox decisions. [D13-r2](plans/0067-messagebox-v4/decision-records/module-boundaries.md) fixes messaging ownership, opaque shared transactions, ordered fences, distinct dispatch permits and staged workflow composition. [D11-r3](plans/0067-messagebox-v4/decision-records/baseline.md) preserves TakeRoom/owner-dirty history in place.

## Authorized execution

The owner authorized the named development tasks, including necessary scoped code, manifests/config/API changes, dependency setup and explicitly requested tests. One task uses one fresh agent; same-task correction may resume that agent; up to 12 concurrent. The coordinator serializes shared files and approved stage-specific gates. Exact future paths and amendments are in the foundation; no blanket directory write or restoration of deleted TakeRoom apps is authorized.

Next: MB4-015 tooling consumes the accepted [immutable D09-r3 core admission](plans/0067-messagebox-v4/execution-run/admissions/MB4-009-r3/admission.json); MB4-016 then manifests/generated lock; MB4-019 contracts → MB4-017 API / MB4-018 web → MB4-020 persistence / MB4-021 harness. D09 full acceptance remains pending its implementation evidence. Artifact-ready handoff never means completed behavior.

## Constraints and remaining gates

All project work and artifacts stay on taskstree-local at /home/vladimir/Documents/MessageBoxV4+ through direct SSH with /bin/sh, login=false. Source V3 at c5148946340d06c9549ea3a539daab723c88fad5 remains read-only. No VM project copies/work, extra sandbox, auth transfer or implicit Superpowers. Node/package/build/test runtimes use approved Docker/Make on local.

Do not delete or overwrite unrelated owner changes, restore old apps from Git, commit/push/switch branches/reset/clean, deploy/publish, send real provider traffic or perform production migration/cutover under this brief. New app contents are created only for their named MessageBox purpose. Shared cache services are not started automatically; accepted infrastructure registry/namespace details are in the foundation.

Concrete external-system origins/keys/accounts are later configuration. UI-P01 full source theme/accent palette and all required runtime, SQL/RLS, provider/native, browser, migration and parity evidence remain owned by their implementation/acceptance tasks. Missing runner, zero executed cases, mandatory skip or unknown capability is not PASS. Playbook v3/v3.1 is absent in ROOT and prog; no other project's rules substitute for it.

## Success criteria

Every audit capability has implemented behavior and required independent evidence or an explicit authorized exception; no cross-tenant leak, lost history, false provider capability or unsafe replay. Internal foundations pass their named checks; full V3 parity and real operational acceptance are separate gates. Current MB4-014 completion is documentary only, with final hashes and preservation checks in its report.

---
## Historical planning brief — preserved verbatim

The following earlier DRAFT is historical evidence, not current authorization or an instruction to restart onboarding.

# Project brief — MessageBox V4+

- Brief status: DRAFT
- Last updated: 2026-11-09
- Source: owner request and clarifications in [confirmed requirements](plans/0067-messagebox-v4/requirements-confirmed.md).
- Current authorization: audit, technical specification, future task breakdown and local dependency dashboard only. Product implementation is not authorized by this planning request.

## Name
MessageBox V4+.

## Problem
Rebuild the existing MessageBox V3 according to prog rules while retaining all existing capabilities. Provide multiple client organizations with isolated complete workspaces, subordinate user access and integration into another system.

## Hypothesis
A modular platform with explicit organization and role boundaries can preserve V3 workflows and support isolated client workspaces and trusted external access. No business metric or deadline has been specified; do not invent one.

## Required scope
- Preserve all evidenced V3 capabilities and compatibility constraints across Telegram, WhatsApp and MAX.
- Platform administrator creates client workspaces and their owners; clients can create additional accesses.
- Isolated cabinets within one platform, as explicitly confirmed by the owner.
- SDK/API integration and single sign-on with an external system.
- Full platform iframe and separate dialogue viewing in the authenticated user's organization/role context.
- Data and provider-state migration with reconciliation and rollback.

## Non-goals for this phase
Product implementation, source fixes, messenger traffic, live data migration, dependency installation, commit/push, deployment and external publication. Existing unrelated target files must not be cleaned or restored.

## Users and main flow
Platform admin provisions client → owner manages own users and channels → employee accesses own organization and role-permitted dialogue workflows → external system uses trusted SDK/API identity mapping to open full cabinet or one dialogue.

## Constraints
All project work is on taskstree-local via direct SSH. Source workspace MessageBox is read-only for this phase; new planning results are in MessageBoxV4+/prog. Target prog rules apply to the proposed implementation; conflicts require explicit decisions. Source V3 SHA and target state are recorded in the audit.

## Success criteria for this phase
Evidence-backed audit, reviewable specification, complete traceable task DAG and functional local dashboard. See [planning package](plans/0067-messagebox-v4/README.md).

## Open questions
Exact external system/IdP/origins, integration distribution details, tenant lifecycle policy, scale targets, acceptable migration downtime and final role/migration mapping. Technical proposals are in the specification and architecture; the brief is not marked APPROVED automatically.
