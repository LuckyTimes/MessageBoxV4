# MB4-093 · Синтетическая репетиция миграции

## Результат этапа A

На `mb4-093-synth-a-01` штатный restore восстановил две изолированные копии snapshot в PostgreSQL 18.6. Штатные MB4-091 preflight и MB4-092 dry-run подтвердили общий boundary, состав файлов и проекции. Dry-run по обеим целям вернул `BLOCKED`, `readyForImport=false`, `activationAllowed=false`. Вердикт этапа — `completed_with_limitations`. [Отчёт и матрица](../../.cache/messagebox-v4/MB4-093/synthetic-rehearsal-input-and-reconciliation-20261128/report.md)

## Входы и воспроизведение

- Политика [D07-r2](../../memory/plans/0067-messagebox-v4/decision-records/migration-policy.md), межмодульный контракт [D13-r2](../../memory/plans/0067-messagebox-v4/decision-records/module-boundaries.md), [mapping MB4-090 A-r2](../../migration/messagebox-v3/mapping.json) и [provider inventory MB4-090 B-r1](../../migration/messagebox-v3/provider-state-manifest.json). [Проверенные ревизии, результаты и SHA](../../.cache/messagebox-v4/MB4-093/synthetic-rehearsal-input-and-reconciliation-20261128/checks/readiness.json)
- Seed определяют фиксированные SQL и fixture-profile MB4-021. Snapshot format `1`, source release `mb4-091-rehearsal-r1`, SQL graph revision `1`, провайдерские версии `fixture-1`. SQL, документы, private config и provider captures привязаны к `synthetic-freeze-b` / `synthetic-snapshot-b`. Точный fixture clock и timestamps берутся из [fixture.sql](../../docker/verification/restore-rehearsal/fixture.sql), без переписывания на текущее время.
- Tenant A содержит Telegram и MAX, tenant B — WhatsApp и MAX. В обоих случаях сохраняется company UUID → тот же tenant UUID. У каждого account сохранены generation, durable, checkpoint, ACK и хеш cursor. Всего 19 units, 22 файла и 499 946 байт. `shared.runtime_ipc` следует политике recreate. [Точные ключи, ACK и пины](../../.cache/messagebox-v4/MB4-093/synthetic-rehearsal-input-and-reconciliation-20261128/offline/mb4-093-synth-a-01/admission-reconciliation.json)
- Слоты `dest-a` и `dest-b` — две полные копии fixture, каждая содержит оба tenant. Они используют отдельные PostgreSQL volumes. Restore допускает только именованные синтетические назначения и возвращает коды контролей для записи в source, повторной цели, частичного SQL, прерывания, missing WAL и ошибки записи. Run ID отделяет все рабочие каталоги и Docker-ресурсы.
- `pg_restore --data-only --file=-` читает бинарный архив MB4-091. Принятый MB4-092 адаптер сравнивает его COPY-граф со схемой, логическим дампом и ACL-пробами обеих целей. Далее точные тесты `import.spec.ts` и `backup.spec.ts` строят и проверяют планы. Для каждой группы сохраняются набор ID, count, полный и approved hashes, причины карантина. По tenant A и B получены 12 и 13 строк соответственно, всего 18 групп. Совокупный SHA-256 `8214ae572513b48f76c678205d4a893a3dfce2bc5b52a207989f4b2bd41979f0`.
- Независимая проба сохраняет файлы исходной копии и меняет только tenant в ключе MAX SDK store. После reseal и пересчёта тестового manifest pin ожидается `required_units`. Пустой ready receipt и подмена identity A на B ожидают `target_identity`. Подмена версии MAX с исходным pin ожидает `snapshot_drift`, а с отдельным эталоном source в preflight — `source_schema_or_version`. При замене caller pin сам dry-run допускает построение того же плана и оставляет `BLOCKED`; для полного допуска нужен независимый proof версии хранилища от Connections и MB4-090. [Наблюдения](../../.cache/messagebox-v4/MB4-093/synthetic-rehearsal-input-and-reconciliation-20261128/offline/mb4-093-synth-a-01/admission-reconciliation.json)

Команды выполняются по SSH из корня проекта. Для нового запуска выбрать неиспользованный `RUN_ID` вида `mb4-093-...`. Снять инвентарь перед offline-проверками и сравнить после. Точный селектор исполняет допущенные spec без dotenv и вывода private payload.

```sh
card=prog/.cache/messagebox-v4/MB4-093/synthetic-rehearsal-input-and-reconciliation-20261128
run_id=mb4-093-synth-a-02
restore=prog/.cache/messagebox-v4/MB4-091/restore-rehearsal/$run_id
checks=$card/offline/$run_id
umask 077
mkdir -p "$checks"
RUN_ID=$run_id make -C prog SHELL=/bin/sh mb4-restore-rehearsal > "$checks/restore.log" 2>&1
python3 "$card/inventory.py" "$restore" > "$checks/fixture-before.jsonl"
/bin/sh "$card/verify.sh" offline "$run_id" > "$checks/offline.log" 2>&1
python3 "$card/inventory.py" "$restore" > "$checks/fixture-after.jsonl"
cmp "$checks/fixture-before.jsonl" "$checks/fixture-after.jsonl"
/bin/sh "$card/verify.sh" quality "$run_id"
/bin/sh "$card/verify.sh" harness "$run_id"
/bin/sh "$card/verify.sh" format "$run_id"
```

## Входы для продуктового rehearsal

1. **MB4-090, Workspaces, Identity и Access.** Передать полную versioned synthetic карту двух tenant и независимые selection/eligibility/provenance proofs для initial owner, ролей, historical/current ACL, identity, session и integration. **Connections** передаёт полный согласованный TG/WA/MAX registry, native identities, SQL/file/WAL snapshots и independently observed store versions под одной границей B.
2. **MB4-092, Messaging и Media.** Передать owning write/readback ports для conversations/subjects, history/ACL, purge/suppression, attachments/cleanup, community/story/call history и durable command/outbox/attempt/inbox/cursor/ACK. Для всех участников D13 нужен общий tenant-bound transaction и single-writer fence. MB4-047/048 владеют delivery и inbound; MB4-058 и Media — файловой частью; владельцы MB4-042/061/062/065 передают свои carriers. Подтвердить по точным результатам, где отражены обработка late/replayed events, неизвестная отправка и commit-before-ACK.
3. **MB4-092 и MB4-021.** Передать принятый durable import journal, contract apply/resume, target proof подготовленной **V4** owning schema, exact selector и sealed run manifest. Journal связывает snapshot/mapping/target с lease, этапом и подтверждённым исходом commit. Для destructive fallback область ограничена именованными новыми изолированными хранилищами с точным перечнем volumes/files и рабочим rollback до любых новых эффектов.
4. **MB4-093.** После допуска этих входов через owning tooling выполнить clean import с before/after ID/count/hash и API/readback от MB4-043/056/066/089. Повторить с тем же журналом, проверить конфликт несовместимого запуска, сбои до/после commit и на file/checkpoint/ACK, resume и возврат до новых эффектов. Для missing/mismatched version, journal, carrier, target или lost fence ожидается отказ с сохранением source/target. Открытие V4 writes и проверка возврата после новых эффектов относятся к MB4-094. Боевые проверки выполняет владелец.
