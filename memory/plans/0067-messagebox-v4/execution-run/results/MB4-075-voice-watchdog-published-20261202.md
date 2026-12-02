# MB4-075 · Браузерная приёмка Voice после watchdog

**Локальный этап — PASS_LOCAL. Полная карточка — BLOCKED.** В Chromium на штатном маршруте кабинета сервер зафиксировал один Voice Send и ответил HTTP 202. Стенд удержал ответ, отсечка по часам Chromium через 20 001 мс прервала ожидание и убрала Composer и предпросмотр. После ручного обновления браузер подтвердил актуальный доступ и выполнил один GET `/api/v1/messages/outgoing-outcome`. Заголовок содержал исходный ключ Send, семь параметров совпали с POST. Ответ HTTP 200 `queued` с `Cache-Control: no-store` полностью совпал с удержанной квитанцией, интерфейс показал «Команда зарегистрирована». [Chromium](../../../../../.cache/messagebox-v4/MB4-075/voice-watchdog-published-20261202/runs/watchdog/browser-results.json) · [Реестр эффектов PostgreSQL](../../../../../.cache/messagebox-v4/MB4-075/voice-watchdog-published-20261202/runs/watchdog/browser-ledger.json)

| Прогон | Результат |
| --- | --- |
| `watchdog` | После восстановления текущего доступа один GET исходного ключа и один POST за весь сценарий. |
| `selection` | Смена выбора на закрытой проекции и возврат назад, затем ручное обновление. Ноль GET исходного ключа. |
| `logout` | Выход из текущей вкладки. Ноль GET исходного ключа. |
| `revoke` | Отзыв сессии из независимого браузерного контекста и обновление исходной вкладки. Ноль GET исходного ключа. |
| `lost202` | Контроль потери ответа в действующем контексте. Один POST и один автоматический GET исходного ключа с совпавшей квитанцией. |

Во всех пяти прогонах PostgreSQL подтвердил по одной новой строке команды, сообщения, попытки, outbox, voice descriptor и voice association и один change intent `message:queued`. Сверка после обновления сохранила эффект Send и строки Media. Треки остановлены, Blob URL отозван, предпросмотр снят. Снимки 69 таблиц побайтово совпали после завершения каждого прогона. Все десять задач private worker завершены, оба слота освобождены, остаток Docker-ресурсов этапа 0. [Сводка и хеши прогонов](../../../../../.cache/messagebox-v4/MB4-075/voice-watchdog-published-20261202/verified-evidence.json)

## Передача MB4-060

Квитанция подтверждает браузерную сверку после COMMIT для **UI-023 / QA-012 / V01, V07–V09** в разрешённом локальном кабинете. Привязка к предыдущему результату MB4-060 и точные SHA-256 трассы Chromium, реестра PostgreSQL и опубликованного исправления MB4-079 записаны в поле `handoff`. [Новая квитанция](MB4-075-voice-watchdog-published-20261202.json) · [Предыдущая квитанция MB4-060](MB4-060-cabinet-watchdog-original-send-20261202.json)

## Оставшиеся критерии

| Критерий | Оставшееся доказательство | Владельцы |
| --- | --- | --- |
| V07/V08 | Сверка браузером исходного ключа после отката Send при исчерпании бюджета транзакции. | MB4-040, MB4-060, MB4-074 |
| G02 / UI-023 / BE-026 / V05, V10, V11 | Полный DONE прямой зависимости MB4-060, допуск D09 для выпуска Voice и штатное долговременное исполнение worker с полным проверочным профилем. | MB4-060, MB4-009, MB4-102, MB4-021 |
| G01 / UI-025 | Привязка TGS/WAS к digest хранимого вложения и актуальному scope, защищённая выдача и допуск рендерера. | MB4-061, MB4-059 |
| M01–M03 / UI-024 | Штатные full/dialog iframe describe, HEAD, GET/Range и отказы по чужим, истёкшим и отозванным grants, включая браузерную композицию. | MB4-059, MB4-082, MB4-083, MB4-084, MB4-086 |

## Проверка и пути

Хост `vladimir-CompName`, cwd `/home/vladimir/Documents/MessageBoxV4+/prog`. После ошибки прав системного SSH include использован допущенный конфиг владельца с `StrictHostKeyChecking=yes` и `BatchMode=yes`. Playbook v3.1 отсутствует. Сверены входы из очереди, 331 файл Web и Contracts, семь файлов публикации MB4-079 и семь исходников Voice с compiled JS. Все 11 файлов независимо собранного Web dist побайтово совпали с опубликованной сборкой MB4-079. [Provenance](../../../../../.cache/messagebox-v4/MB4-075/voice-watchdog-published-20261202/provenance.json) · [Сборка](../../../../../.cache/messagebox-v4/MB4-075/voice-watchdog-published-20261202/build/p2/build.log) · [MB4-079](MB4-079-voice-watchdog-readback-20261202.json)

Chromium 156.0.8078.80 с sandbox и синтетическим WAV, PostgreSQL 18.6 с 90 миграциями 078_001 и штатный compiled AppModule с локальным Unix worker. Реальный MediaRecorder дал предпросмотр и отрицательную проверку допуска байтов. Для положительного Prepare закреплённый WebM подставлен на multipart-границе. PostgreSQL, Chromium и API использовали loopback в сетевом пространстве без внешнего интерфейса и опубликованных портов. Боевые проверки остаются у владельца.

Chromium **15/15**, HTTP/PostgreSQL **5/5**, пять целевых Vitest-файлов **38/38**, `make check` PASS. [Журнал проверок](../../../../../.cache/messagebox-v4/MB4-075/voice-watchdog-published-20261202/quality-final.log)

```sh
stage=.cache/messagebox-v4/MB4-075/voice-watchdog-published-20261202
make -f "$stage/verify.mk" build-web RUN_ID=p2
make -f "$stage/verify.mk" g02 RUN_ID=watchdog JIT=off FAULT=hold FORWARD=serial BOUNDARY=
make -f "$stage/verify.mk" g02 RUN_ID=selection JIT=off FAULT=hold FORWARD=serial BOUNDARY=selection
make -f "$stage/verify.mk" g02 RUN_ID=logout JIT=off FAULT=hold FORWARD=serial BOUNDARY=logout
make -f "$stage/verify.mk" g02 RUN_ID=revoke JIT=off FAULT=hold FORWARD=serial BOUNDARY=revoke
make -f "$stage/verify.mk" g02 RUN_ID=lost202 JIT=off FAULT=cut FORWARD=serial BOUNDARY=
make -f "$stage/verify.mk" quality RUN_ID=final
python3 -B "$stage/verify-evidence.py" "$stage" watchdog selection logout revoke lost202
sha256sum -c "$stage/web-build-inputs.sha256"
```
