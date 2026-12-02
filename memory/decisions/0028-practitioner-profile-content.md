# 0028. М22b — контент профиля, независимые услуги и медиа

- Status: Accepted — 2026-11-01, владелец: «да принимай и делай».
- Date: 2026-11-01.
- Task: [М22b / 0021](../plans/0021-m22b-practitioner-profile.md).
- Related: [ADR0011](0011-domain-boundaries.md), [0012](0012-booking-transactions.md), [0018](0018-media-storage-access.md), [0020](0020-shared-catalogs.md), [0023](0023-practitioner-city-gate.md), [0024](0024-time-schedules-money.md).

## Context

- М11/М22a уже создали practitioners.profiles с id/accountId/name/city. Второй профиль не нужен; принятый М22a не содержит onboarding/city gate или revision-конфликтов смены города.
- М12 предоставляет CatalogsFacade.resolveActivities/resolveServices с текущими name/visible/missingIds в переданном transaction context.
- На момент проверки отсутствуют modules/media и contracts/src/media.ts. У М14 готовы S01/S01b; foundation S02–S06c не реализован. Его финальный S08 зависит от настоящих consumers/М34.
- Исходный Draft М22b оставляет выбор API, validation, hidden selections, денег и photo policy открытым. Всё ниже — предложение, не принятое изменение брифа/API.

## Accepted decision

### 1. Контент и доступ

Расширить существующий профиль: name, nullable description/education, пять собственных публичных контактов phone/contactEmail/telegram/whatsapp/website. Контактный email не заполнять из login email.

Предлагается разрешить редактировать имя с действующей PractitionerName validation: trim, 1–200 Unicode code points. Description/education — обычный well-formed Unicode text, trim; пустое значение →null. Новых продуктовых ограничений длины для них не вводить, HTML не исполнять.

Контакты: trim, пустое значение →null; email валидируется как email, website допускает http/https. Phone/Telegram/WhatsApp сохраняются как текст без угаданного обязательного формата и новых ограничений длины. Лимиты описания/контактов holding не переносить на мастера молча.

PATCH: отсутствующее поле сохраняет значение; null очищает необязательное поле; пустой PATCH/неизвестные поля отклоняются. contacts изменяется по отдельным полям, имя не очищается. Content PATCH не пересохраняет city/selections/media.

Last-write-wins только для явно переданных content полей в общей write transaction. Город продолжает ADR0023 без нового expectedRevision/city gate. Media version имеет отдельную область действия (§5).

Self — только текущий active practitioner/свой профиль. Admin читает active/blocked/deleted и редактирует active/blocked. Запись повторяет authorize/target type/status/ownership внутри BusinessUnitOfWork; guest/expired/revoked →401, роль →403, неизвестная/недоступная цель →404, deleted target write →403. Ответы private/no-store.

### 2. Независимые selections и скрытые записи

Practitioners хранит activity IDs и service offerings, unique(profileId, activityId/serviceId). Definitions/names/visibility остаются в catalogs; без cross-module FK/SQL joins и копий названий.

Предлагается delta API:

- Activities: `{addIds: UUID[], removeIds: UUID[]}`.
- Services: `{upsert: [{serviceId, price: null | {minor: string, currency: "RUB"}, durationMinutes: null | integer}], removeIds: UUID[]}`. Оба nullable поля обязательны внутри upsert.
- Пустая операция, duplicate IDs, ID одновременно в add/upsert и remove →400, без частичных изменений. Повторное добавление уже выбранного видимого ID не создаёт дубль.
- Add/upsert принимает только существующие сейчас видимые definitions; CatalogsFacade проверяется в общей transaction под тем же lock, что hide. Недоступный ID →422 PRACTITIONER_SELECTION_UNAVAILABLE.
- Remove удаляет только собственную связь, допускает уже отсутствующую связь; hidden связь можно удалить явно, но она никогда не теряется от отсутствия в UI/DTO.
- Self details содержит только видимые selected definitions/offerings; admin details содержит также hidden selections с visible. Self не получает hidden names/definitions. Delta не требует присылать hidden записи обратно.
- Hide service сохраняет offering/price/duration, restore возвращает их. Hide activity и любые activity edits не изменяют services; activities не выводятся из service categories.

Все изменения запроса атомарны. Rename отражается следующим read через facade. Параллельный hide/add разрешается порядком общего lock; неизменная видимость после commit не обещается.

### 3. Цена и длительность

Предлагается RUB/целые копейки по rules/contracts/database и ADR0024: domain bigint, PostgreSQL bigint, JSON decimal integer string price.minor плюс currency="RUB". Пример125.13 RUB →`{minor:"12513",currency:"RUB"}`. Цена строго положительна; null — не указана. Дробнее копейки отклонять без округления/binary-float расчёта.

Вместимость PostgreSQL bigint — техническая проверка, отдельного продуктового максимума не вводить. Duration — null либо положительное целое число минут с проверкой технической представимости;25/50 допустимы. Оба значения optional независимо; room grid/min/max не используются. Нет цены по локациям, платежей или тарифа аренды.

### 4. HTTP и UI

Все routes под /api/v1. Существующие strict PractitionerProfileResponse и city GET/PUT М22a сохранить; новые details не меняют контракт старого read.

| Route | Назначение |
|---|---|
| GET /practitioners/mine/details | Self details существующего профиля |
| PATCH /practitioners/mine/content | Частичное изменение контента/контактов |
| PATCH /practitioners/mine/activities | Delta activities |
| PATCH /practitioners/mine/services | Delta offerings |
| PUT /practitioners/mine/media | Итоговый набор после М14 |
| GET /admin/practitioners/:id/details | Admin details, id=profile ID |
| PATCH /admin/practitioners/:id/{content,activities,services} | Те же admin операции |
| PUT /admin/practitioners/:id/media | Admin media после М14 |

GET/PATCH/PUT →200 с details/section DTO. Malformed input/UUID →400, domain validation →422, media revision mismatch →409 PRACTITIONER_MEDIA_CHANGED. ApiError без чужих данных/storage paths; actor/accountId/city/raw zone в body не принимаются.

UI proposal: /account/profile (private preview), /account/profile/edit (self editor), /admin/accounts/:id/practitioner (admin editor, account ID). Profile ID admin получает существующим read М22a. Реальные HTTP client/Zod/TanStack Query/UI-kit, те же компоненты в Storybook; loading/error/pending/reload и ошибки сохранения видимы.

Public visibility/routes — М34/М41b; schedule — М25. Search/association/booking остаются их пакетам. Private preview не закрывает public acceptance или полный A32.

### 5. Медиа: требуется выбор владельца

Рекомендуемый вариант A: одно необязательное основное фото и упорядоченные сертификаты image/PDF, суммарно≤20. С фото≤19 сертификатов; без фото допустимы20. Ограничение на число фото пока только предложение, не утверждённая квота.

Вариант B: несколько фото с явным выбором основного/порядком и сертификаты; суммарно≤20. Для B включить gallery/cover/order поля и UI в точные scopes до кода; owner policy автоматически не переносится.

Для A предлагается PUT media `{expectedMediaRevision, photoId: UUID|null, certificateIds: UUID[]}`. Duplicate IDs между видами/внутри списка отклоняются. Для B DTO уточняется после выбора.

Practitioners владеет references/назначением/порядком; media — bytes/metadata/lifecycle/квотой ADR0018. В качестве targetRevision при practitioner upload предлагается отдельный mediaRevision, который изменяется только при изменении media набора/назначения/порядка. Content/city не получают конфликтный протокол.

Bytes готовятся настоящим М14 вне lock. Attach/remove/replace проверяет actor/ownership/media revision/owner/target/purpose/state/итоговую квоту под одним lock; ссылки/lifecycle коммитятся вместе. Ошибка сохраняет старый набор. При двух concurrent writes с одной revision проигравшая получает409 и перечитывает данные; квота не превышается.

До М34 attached media выдаётся только private owner/admin через настоящий operations access. Storage URL, always-visible, mock upload и обход content validation недопустимы.

### 6. Порядок и prerequisite

Владелец запросил весь М22b при отсутствии вопросов. API/model/photo policy ещё не приняты; М14 отдельный пакет и автоматически не запускается.

Рекомендуется после решения владельца реализовать недостающий настоящий М14 foundation для practitioner, затем завершить весь М22b автономно по внутренним milestones. Полный М14/S08 не является prerequisite: он ждёт consumers/М34. Всю S06c matrix также не закрывать без остальных target kinds, включая М20; practitioner readiness фиксировать отдельно.

Альтернатива: после принятия S01 выполнить независимый content/offerings М22b, media оставить blocked до отдельного запуска М14. Это частичное выполнение, не Done полного М22b.

Точные медиа-сигнатуры/исполняемые scopes сверить с реализованным foundation; предполагаемые facade methods из Draft не заменяют зависимость.

## Verification proposal

Только targeted acceptance через существующий Make sh в Docker; материалы в prog/.cache/m22b. Без новых dependencies/config/test framework, demo migration/reset, commit/push и секретов в файлах.

- API: self/другой practitioner/owner/guest/admin, blocked/deleted, revoke при ожидании lock, omitted/null/rollback, reload/API restart, city preservation и migration старых profiles.
- Offerings: A08/A10/profile subset, обе nullable комбинации,25/50, zero/negative/fractional rejection, activities removal, hide/restore/rename, hidden retention после unrelated patch, concurrent hide/add.
- Media после foundation:20 mixed и отказ21, границы bytes/validation М14, чужой/подменённый/purpose-mismatch ID, concurrent attach, failed replacement/rollback, private read и отсутствие storage URL.
- Browser: self/admin реальные reload/validation/failures/pending, contact email без login email, legacy city=null без блокировки password/logout; Storybook тех же компонентов.
- make check после code set; targeted существующие М22a/М11 regressions при изменении общего профиля. Только owned probe DB/cleanup в finally; отсутствие prerequisite даёт nonzero, не PASS. Full suite не входит.

## Consequences

Потребуются additive schema/generated migration, новые API/фасадные методы; сейчас они не изменены. Нужны принятие §§1–4, выбор A/B и порядок с М14. Brief менять под media policy только после прямого решения владельца.

## Acceptance

Не принято. S01 acceptance/М22b не Done; S02+ и М14 не запущены этим рассмотрением.

## Owner acceptance — 2026-11-01
Принят рекомендуемый вариант целиком: §§1–4, одно основное фото и сертификаты суммарно≤20; отдельный mediaRevision. Разрешено сначала выполнить необходимый М14 practitioner foundation, затем весь М22b автономно. Предыдущие формулировки об ожидании/альтернативе описывают предложение; вариант B не выбран. Новые API/model и требуемые ADR0018 dependencies/config входят в разрешённый scope.

## Owner decision: media blocked — 2026-11-01
Compatibility probe .cache/m22b/validator-research.json: valid APNG (2 frames) is reported by sharp0.35.5 as ordinary PNG without pages, so sharp alone cannot enforce ADR0018 animation rejection. qpdf12.2.0 JSON exposes active objects including compressed ones. Proposed additional file-type22.3.0 (MIT, Node>=22) was reviewed from its official npm source; owner explicitly selected «Оставить медиа заблокированными». Do not install this dependency or weaken validation. Practitioner media implementation/acceptance remains blocked. Continue independent content/activities/services/private UI/read under accepted §§1–4. Full М22b/media foundation not Done.

## Implementation evidence — 2026-11-01
Accepted §§1–4 implemented for content/contacts/independent selections/offerings/private API/UI/preview. Details exposes editable for actual target account to support deleted admin read-only. Additive generated0009 preserves existing profiles and bigint money. make check PASS; API20/browser17/Storybook12/security+upgrade3/М22a19 PASS. Media remains owner-blocked; no storage/HTTP/attach or public acceptance claimed. Reports .cache/m22b/acceptance-summary.json, scope/status plan0021.
