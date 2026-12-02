# MB4-042 · Синтетическая проверка purge

**Локальные проверки прошли. Публичный purge в основном AppModule остаётся закрыт.**

Проверки выполнены через Docker и Make на `taskstree-local` (`vladimir-CompName`, `/home/vladimir/Documents/MessageBoxV4+/prog`). Каждый прогон использовал отдельную PostgreSQL с синтетическими данными, без опубликованных портов. Скопированные исходники, тестовые миграции и доказательства сохранены в `.cache/messagebox-v4/MB4-042/purge-current-078-20261202/`.

| Прогон | Результат |
| --- | --- |
| Совместный кандидат D13, профили A и B | По 15/15. В PostgreSQL удалены строки истории звонков, квитанции и ревизии. Исходные envelopes заменены маркерами с сохранением идентификаторов и fingerprint. Проверены откат после записей, повтор, ACL, гонки блокировок и подавление старых событий. Профиль B меняет порядок входных данных. Media, delivery, ingress и message подключены через тестовые порты этого кандидата. |
| Текущие Messaging-участники с миграцией поверх 078_001 | 7/7. Проверены штатное удаление сообщения и его read marker, сохранение соседних диалогов, откат при ссылке из outbox, устаревший снимок, late status и echo, rebind и остановка delivery до записи evidence. Генератор добавил 2 миграции, сохранил 90 предыдущих записей и три новые таблицы FORCE RLS. |
| Start и Takeover на копии 078_001 с Call History | 4/4. Роль получила UPDATE только на `session_id` и `history_group_id`. Оба HTTP-сценария ответили 200. Новая сессия получила подходящий pending-звонок. Прежняя привязка и другая историческая группа сохранились. Сбой после записи связи и ledger вернул 503 и откатил обе записи. Повтор тем же ключом вернул 200. Проверка использовала сохранённый адаптер pending association. |
| Штатная Media на 078_001 | 3/3. При откате файл и состояние `uploaded` сохранились. Commit оставил долговечную запись `cleanup`. Сбой доступа к хранилищу сохранил запись, а повтор удалил только целевой файл. Следующий повтор обработал 0 записей. Файл другой организации сохранился. |

[Профиль A](../../../../../.cache/messagebox-v4/MB4-042/purge-current-078-20261202/historical-purge-a.log) · [Профиль B](../../../../../.cache/messagebox-v4/MB4-042/purge-current-078-20261202/historical-purge-b.log) · [Текущий Messaging](../../../../../.cache/messagebox-v4/MB4-042/purge-current-078-20261202/runs/owner-current3/test.log) · [Start/Takeover](../../../../../.cache/messagebox-v4/MB4-042/purge-current-078-20261202/call-association/runs/owner-calls1/test.log) · [Media](../../../../../.cache/messagebox-v4/MB4-042/purge-current-078-20261202/media-cleanup/runs/owner-media1/test.log)

Команды для повторного прогона из `prog` со свободными идентификаторами.

```sh
d=.cache/messagebox-v4/MB4-042/purge-current-078-20261202
make --no-print-directory -f "$d/verify.mk" historical LANE=purge-a RUN_ID=new-d13
make --no-print-directory -f "$d/verify.mk" historical LANE=purge-b RUN_ID=new-d13
make --no-print-directory -f "$d/verify.mk" verify RUN_ID=new-owning MODE=published
make --no-print-directory -f "$d/call-association/verify.mk" verify RUN_ID=new-association
make --no-print-directory -f "$d/media-cleanup/verify.mk" verify RUN_ID=new-media
```

Первая попытка повторить исторический скрипт остановилась на контрольных суммах действующего журнала. Повтор выполнен из ранее зафиксированного снимка с проверкой SHA. Два первых запуска текущего стенда выявили устаревший Contracts dist и скопированный TypeScript build cache. Финальный прогон собрал Contracts и Nest заново. После всех успешных прогонов осталось 0 ресурсов их Compose-проектов. Контрольные суммы общего журнала, security inventory и точек композиции совпали.

В полной карточке открыты совместное подключение штатных владельцев в текущем AppModule, согласованная общая миграция, исходящая команда с оставшейся ссылкой из outbox, новый нативный inbound и подтверждение purge в браузере. До этого статус полной карточки **BLOCKED**. [Карточка](../../tasks/MB4-042.md)

