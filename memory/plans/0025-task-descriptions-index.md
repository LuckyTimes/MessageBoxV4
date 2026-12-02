# Описания задач М09–М25

- Подготовлено 2026-11-01: 18 отдельных описаний, включая М22a и М22b.
- Выполнено последовательно: один новый субагент на один пакет, завершение его сессии перед следующим.
- Каждый документ содержит Goal / Scope / Constraints / Done when, этапы, зависимости и вопросы перед реализацией.
- Состояние на момент подготовки: планы были Draft, autonomous=false; актуальные статусы уточнены в таблице ниже. Описания подготовлены, но частично не готовы к реализации из-за перечисленных вопросов.
- Код, зависимости, БД и runtime не менялись; реализация пакетов и их приёмка не запускались.

| Пакет | Описание | Состояние постановки |
|---|---|---|
| M09 | [Хранение аккаунтов и авторизация](0007-m09-auth-persistence.md) | Draft; вопросы перед реализацией |
| M10 | [HTTP-авторизация и формы](0008-m10-auth-ui.md) | Draft; вопросы перед реализацией |
| M11 | [Администрирование аккаунтов](0009-m11-admin-accounts.md) | Done; API 19/19, browser 13/13; гостевая A01 отдельно |
| M12 | [Серверные справочники](0010-m12-shared-catalogs.md) | Draft; вопросы перед реализацией |
| M13 | [Административные интерфейсы справочников](0011-m13-admin-catalogs.md) | Done; check PASS, browser/API27/27, Storybook13/13; полные A08/A09/A32 отдельно |
| M14 | [Медиа](0012-m14-media.md) | Медиа перенесены владельцем в backlog B009. Подготовка сохранена; реализация и приёмка М14 не завершены. Текущие немедийные задачи не зависят от М14. |
| M15 | [Серверная география](0013-m15-geography.md) | Done; повторная приёмка02.11: check/config, controlled13/13, quota5/5, proxy2/2, dev/runtime TLS, live6/6 PASS; owned DB0, tunnel blocker снят. |
| M16 | [Холдинг и локации](0014-m16-holding-location.md) | Done; private/admin API, isolated19/19, migration0005; география/карта — М19 |
| M17 | [Интерфейс холдинга](0015-m17-holding-ui.md) | Done по принятому владельцем объёму без медиа (02.11.2026). Данные/private UI холдинга опубликованы0654e84; make check и exact-tree check, API7/browser13/Storybook9 PASS. Фото перенесены в B009. Public/location приёмка остаётся в М34/М18/М40. |
| M18 | [Редактирование локации](0016-m18-location-ui.md) | Готово: private owner/admin редактор, поиск/явный выбор адреса, OSM marker drag, город/зона и пять контактов. Check, API lifecycle12/live10/browser11/Storybook10 PASS. Ошибки/retry/stale search и права проверены; public/полный A26 — поздние пакеты. |
| M19 | [Сохранённая карта и фотографии](0017-m19-static-map-media.md) | Готово: Geoapify PNG800×450 zoom15 с атрибуцией, durable fsync/rename, startup/hourly GC24h с проверкой DB references/pins. SIGKILL/recreate сохраняет SHA/mtime, удаляет orphan/tmp; offline private read без engine/provider PASS. Фото — B009; public — М34/М40. |
| M20 | [Серверная модель комнат](0018-m20-rooms-backend.md) | Done; ADR0026, atomic defaults30, migration0007, API26/26, М16 regression19/19; внешняя media build ошибка в плане |
| M21 | [Интерфейс комнат](0019-m21-rooms-ui.md) | Done: одна кнопка/atomic content+equipment, private room page/location cards; API/browser26, Storybook8, make check PASS. ADR0037; фото B009/public М40/booking М30. |
| M22a | [Профиль мастера и первый выбор города](0020-m22a-practitioner-city.md) | Done; registration city, no onboarding/409; check PASS, API19/browser13, live4/4 |
| M22b | [Содержание страницы мастера](0021-m22b-practitioner-profile.md) | Done по принятому владельцем объёму без медиа (02.11.2026). Content/contacts/independent offerings/private API/UI/preview опубликованы06fe6e1; check/exact-tree PASS, API20/browser17/Storybook12/security+upgrade3/М22a19 PASS. Фото/сертификаты перенесены в B009; публичная приёмка остаётся в последующих пакетах. |
| M23 | [Время и расписания](0022-m23-time-domain.md) | Done; ADR0024, targeted53/53, T01 PASS; перевод часов — B008 |
| M24 | [Расписания комнат](0023-m24-room-schedules.md) | Done; LWW, geography foundation, API14/browser15/upgrade1/Storybook7/check PASS |
| M25 | [Информационное расписание мастера](0024-m25-practitioner-schedules.md) | Done: собственное informational schedule, weekly/exceptions replacement, profile-city zone, atomic LWW, private own/admin API/UI/read; generated0011, check/API15/browser13/upgrade1/Storybook7 PASS. Поздние booking/association/public/search проверки — М30/соответствующие пакеты/М34/М41a; опубликовано1aecf5c; demo не обновлялось. |

## Вопросы, влияющие на порядок реализации

- М11 / М16 / М22a: минимальные реальные holding/profile и атомарное создание завершены в М11 (ADR0019); М16 завершён; полный М22a не запущен.
- М14: перенесён в B009; не блокирует текущие немедийные пакеты.
- М18 / М19: Done — editor/static PNG/lifecycle/runtime/Storybook приняты; public/полный A26 и фото B009 остаются в своих пакетах.
- М20: minimal default rental settings приняты/реализованы (ADR0026, horizon30, atomic create). М24/М26–М27 расширяют ту же основу; расписание/тариф/availability остаются их scope.
- Публичные страницы и файлы: явно учесть поздние правила видимости М34; private preview не закрывает публичную приёмку.
- М23: принять representation времени/DST и выполнить T01 до приёмки targeted schedule.spec.ts.

Полный список конкретных вопросов находится в разделе Questions / readiness gate каждого описания. Уже принятые ADR и требования не заменены новыми решениями.

## Проверка

Документационная проверка: покрытие всех 18 пакетов, обязательные разделы, Draft/autonomous=false, отсутствие выполненных milestones, локальные ссылки и anchors, whitespace новых файлов через git diff --no-index --check; общие изменения через git -C prog diff --check. Runtime и тесты приложения для этой задачи не требуются.

## М26 — проверка и реализация02.11.2026

[План0026](0026-m26-rental-terms.md), ADR0031: minimum15..240, rental<=1440, draft/null приняты владельцем. Domain/contracts реализованы; targeted139/139, typecheck и own lint PASS. Финальный общий make check PASS; source SHA256 всех6 файлов unchanged; М26 Done. Поздние UI/persistence/availability проверки остаются М27/М28.

## М27 — реализация02.11.2026

[План0027](0027-m27-rental-settings.md), ADR0035. Готово: room_settings/private owner-admin API/desktop UI, atomic LWW без409; точные копейки и nullable draft. API13/browser14/unit4/upgrade1/Storybook6 и общий make check PASS. План0027/ADR0035; брони/availability/public — поздние пакеты.

## М28 — реализация02.11.2026

[План0029](0029-m28-availability.md), ADR0038: Done. Единый availability evaluator использует Schedule/RentalTerms; порты snapshot/context/account/page/occupancy, точная цена, room servicing и rental-only конфликт мастера. Общий make check и73/73 targeted tests PASS. Реальная booking persistence/транзакционные гонки, public state и UI/search/calendar интеграции — поздние пакеты.

## М34 — публикация и видимость02.11.2026

[План0028](0028-m34-publication.md), ADR0036. Готово: publication/closure, computed visibility, safe public reads/maps; API17/unit8/upgrade/restart/scoped lint и общий check PASS. План0028/ADR0036.

## М36 — приёмка02.11.2026

[План0031-М36](0031-m36-association-domain.md), ADR0039-association-lifecycle: Done. Domain/contracts; targeted66/66, exact-tree и повторный общий make check PASS. Блокер М29 снят. Persistence/API/UI остаются М37/М38.

## М33 — полная приёмка02.11.2026

[План0030](0030-m33-manual-blocks.md), ADR0039-manual-blocks: Done.
Private owner/admin CRUD, history/soft removal, immutable interval и общий lock.
Общий make check, standalone24 и real booking9 PASS: preservation всех полей брони,
overlap/removal, concurrent confirmation/block и post-lock reread. Зависимость М29 закрыта;
UI календаря остаётся М42. Evidence .cache/m33/closure/.

## М29a/М29b — реализация02.11.2026

[План0031-М29](0031-m29-booking-confirmation.md), ADR0040: Done. Bookings/snapshots/attempts и private confirmation, общий lock/М28, real М33 block occupancy; exact numeric(30,0) total разрешён владельцем. Final make check, T02/upgrade и real DB/Vitest5 групп PASS; rollback/recreation/retry/цена/room+practitioner races/auth проверены. Evidence .cache/m29/acceptance-summary.json. UI/details — М30, full lifecycle — М35. Demo/commit/push не менялись; local/published migration overlay сохраняется.

## М30 — приёмка02.11.2026
[План0032-М30](0032-m30-booking-ui.md), ADR0041. Полный Scope принят владельцем.
Private read-only quote/details и desktop UI выбора интервала, явной новой цены,
same-attempt retry и страницы брони с историческими снимками/актуальными контактами.
Общий make check, API/browser19, Storybook4+JS0 PASS; owned DB cleanup подтверждён.
Evidence .cache/m30/; demo/commit/push/dependencies/migrations не менялись.

## М31 — приёмка02.11.2026
[План0032-М31](0032-m31-booking-cancellation.md), ADR0042: Done. Private list и отмена хозяином/мастером до старта, admin до конца; общая причина/actor/time, immutable intervals/receipt, освобождение servicing. API/browser/upgrade20, Storybook3+JS0, check PASS. Evidence .cache/m31/. Demo/commit/push не менялись.

## М32 — сокращение обслуживания02.11.2026
[План0033](0033-m32-servicing-shortening.md), ADR0043. Backend/UI owner/admin,
строгое уменьшение кратно15/до0 до текущего конца; общий lock, immutable price/terms/receipt,
общая availability. make check, API/browser20 и Storybook6+JS0, owned cleanup PASS.

## M35a/M35b — реализация02.11.2026

[План0034](0034-m35-lifecycle.md), ADR0044: M35a/M35b Done. Private lifecycle/атомарные массовые отмены, block/unblock/logical delete guard/revoke, publication UI и двойное подтверждение на TasksTree kit. Final make check, real DB/Vitest8 (64 checks), browser7, Storybook10+JS0 и M31 regression10+cleanup PASS. Полная A07 associations остаётся M37. Evidence .cache/m35/.

## М37 — persistence/API associations
[План0036-М37](0036-m37-association-persistence.md), ADR0046: Done. Backend API/storage/delete coordination; check/unit66/real DB33/М35 regression PASS. UI/public links — М38. Evidence .cache/m37/.

## М42 — календарь хозяина02.11.2026
[План0036](0036-m42-owner-calendar.md), ADR0045: Done. Private range API, day/week/month, room columns/filter, servicing/manual blocks и existing М33 mutations. Working/exact-tree check, API/browser17, Storybook8+JS0 и owned cleanup PASS. Evidence .cache/m42/release/.

## М38 — заявки, история и публичные связи

[План0037-М38](0037-m38-association-ui.md), ADR0048: Done. Private UI/actions/history, admin hidden read-only, public approved links. make check, unit66, real API/browser15, Storybook11+JS0 PASS; owned cleanup PASS. Evidence .cache/m38/release/. Опубликовано в GitHub main:c1f96a5e12d94470469232dfcc9ef1e16b59662d; live dashboard21380 4/4 PASS. Demo/main DB не менялись.


## М43 — календари мастера на основе М42, 02.11.2026
[План0035](0035-m43-practitioner-calendars.md), ADR0047: Done. Общий shared/calendar для М42/М43, профильная зона/свои брони и busy-only календарь комнаты, выбор интервала в М30 без автоматического подтверждения/округления. Working/exact check, М43 API/browser17, М42 regression17, М30 regression19, Storybook7+8/JS0 и owned cleanup PASS. Evidence .cache/m43/. Чужой overlay, demo/основная БД/deps сохранены; commit/push не выполнялись.

## M44 — административные экраны
[План0038](0038-m44-admin-screens.md): Done, S01–S06. Admin city editor/navigation; остальные ресурсы, скрытая история и действия проверены. Final check, M44 API/browser14, scoped regression и Storybook5+JS0 PASS; cleanup PASS. M31 synthetic migration-upgrade отдельно FAIL, не изменён. Evidence .cache/m44/.

## M41a — поиск мастеров02.11.2026

[План0038](0038-m41a-practitioner-search.md), ADR0049: Done. Публичный поиск/guest city lookup; explicit activity/services AND, location precedence, разные зоны и отдельные информационные пересечения. Общий make check, targeted17/API11/scoped lint и owned cleanup PASS. M41b UI отдельно.

## М39a — поиск локаций и доступных комнат
[План0038](0038-m39a-location-room-search.md), ADR0049: Done. Public location/room search, city/equipment AND, полный интервал, персональная доступность мастера. API12/12/cleanup/scoped lint/exact и working make check4 PASS, local/live dashboard21380 4/4 PASS. Общий blocker снят разрешённой правкой actorId в LocationEditorPage. М39b/М40 отдельно. Evidence .cache/m39a/.

## M39b — цены в поиске комнат

[План0039](0039-m39b-location-search-prices.md), ADR0050: Done. Цены только мастеру,403 на запрещённый фильтр, inclusive bounds и from по matching rooms; справочная hourly price. API19+cleanup/money87/practitioner API10+cleanup/scoped lint и общий check4 PASS. Первые3 общих блокера M41b устранены её исполнителем; продолжение разрешено владельцем. Evidence .cache/m39b/.

## M41b — публичный каталог и страницы мастеров

[План0039](0039-m41b-practitioner-catalog-ui.md): Done, S01–S05. Guest catalog, city/location precedence, activity/services AND, informational partial overlaps, полный public profile и approved links. Final check, real API/browser13, M41a regression11, Storybook9+JS0 и owned cleanup PASS. Фото/сертификаты B009. Evidence .cache/m41b/.

## M40 — постановка 2026-11-02
- [Публичный каталог площадок](0040-m40-public-location-catalog.md): Done: полный Goal/Scope/Constraints/Done when и реализация. Plan0040/ADR0051; check, API/browser13, Storybook11+JS0, M39 regression19+cleanup PASS.

## M45 — интегральная приёмка, 2026-11-02
[План0041](0041-m45-integral-acceptance.md): Done; Goal/Scope/Constraints/Done when и autonomous S01–S04. A01–A33, check/build и постоянные демоданные; B009 и M46 исключены, дефекты отдельно. Матрица: memory/verification/m45-acceptance.md; evidence .cache/m45/.

M45 итог: Done; [0041](0041-m45-integral-acceptance.md), [матрица A01–A33](../verification/m45-acceptance.md), check/build, 487+160 PASS, постоянные демоданные готовы.
