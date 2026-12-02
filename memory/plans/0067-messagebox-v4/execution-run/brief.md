# MessageBox V4+ — autonomous execution
Owner authorization (2026-11-09): «Ты остаешься супервизором ... Одна задача - один субагент, на каждую следующую задачу - новый субагент. Делай все задачи короторые мы вынесли в разработку».
Integration clarification: «нужна возможность связывать потом будем» — build configurable SDK/API/SSO and embedding capability; a concrete external system is connected later.
## Goal
Execute the described development backlog, preserve V3 capabilities, progress by dependencies, one fresh agent per task, up to 12 concurrent; requested gpt-6-astra / ultra.
## Scope
103 named task descriptions and their named write scopes. Current decision tasks may prepare alternatives in parallel but must consume finalized predecessor evidence before final acceptance. Coordinator alone owns shared registry/dashboard/status/plan and queue.
## Constraints
All permanent owner rules copied verbatim in owner-rules.md remain binding; read actual current /home/vladimir/AGENTS.md as well. Direct SSH taskstree-local, cwd /home/vladimir/Documents/MessageBoxV4+, /bin/sh login=false, no Bash, all project operations/materials only local within project. No auth transfer/VM copy/additional sandbox. Existing owner dirty history preserved. No commit/push/branch switching/cleanup/restore. No production cutover, real provider sends or real customer migration from a broad development instruction. No Superpowers. Missing playbook is reported, not substituted.
Historical planning-only authorization is superseded by this owner instruction. Routine reversible technical decisions within the described approved development scope are delegated; record actual decision maker honestly. Do not fabricate owner approvals or evidence. Keep destructive/live/operational gates pending.
Use existing full Goal/Scope/Constraints/Done when descriptions. Named implementation, dependency/config/API and tests necessary to those tasks are authorized in scope; do not add unrelated features.
Foundation verification cycles documented in description-run/coordination-findings.md require explicit implementation milestones, not fabricated PASS.
One task per agent. Followup may correct/finalize the SAME task; never assign next task to an old agent. Shared composition/export/Make/migration journal writes need coordinator serialization. No shared-file writes by decision agents.
## Done when
Observable acceptance plus exact evidence is met; report checks and limitations. Preparation, generated code and internal unit PASS alone are not all-product parity. Update dashboard from actual state. Each report must include host/cwd, changed paths and hashes.

## Operational boundary
MB4-091/093/094/095/099 development of tools, synthetic rehearsals, runbooks and release evidence is authorized. Their flags for real data/real operations remain separate and false. MB4-100 real cutover and MB4-103 live-channel acceptance are not implicitly authorized; preparation may proceed when dependencies allow, actual external operations require a concrete later authorization.

## Owner steering — 2026-11-12

«ты должен делать задачи согласно prog»; «не надо ничего интеграрировать, ты задачи принмай и кледующим приступай. Перечитай подход prog». Supervisor accepts each task against its own scope/done-when or returns it for correction, then dispatches next task to a new executor. Do not add a separate integration or combined-product phase beyond the task description. Current precise steering: [owner-task-acceptance-steering-20261112.json](resume-20261112/owner-task-acceptance-steering-20261112.json). Existing history and SSH/runtime rules preserved.

## Owner authorization — additional attempts for every task

2026-11-15T22:17:16.686840+00:00. Owner replied «да разрешаю на все зхадачи» to continuing MB4-082 beyond N3. Additional correction/check attempts are authorized for every dashboard task without repeat permission solely due to the three-check threshold. Preserve all prior attempts, error counters and evidence; do not weaken quality, change task criteria or silently raise model/effort. Other permissions and permanent SSH rules remain unchanged. Record: continuation-20261115-sequential/owner-extra-attempts-all-tasks.json.
