# 0026. М20 — private room drafts и минимальная rental-основа

- Status: Accepted — владелец принял предложения1–3: «1, 2, 3 все ок делай задачу», 2026-11-01.
- Date: 2026-11-01
- Supersedes: —; уточняет ADR0011/0012/0020/0022.
- Related: [М20/S01](../plans/0018-m20-rooms-backend.md#проверка-постановки--2026-11-01).

## Context
- М12/М16 и auth/transaction foundation готовы; rooms/settings persistence ещё нет.
- ADR0011 требует атомарного создания room descriptor и default rental settings.
- М24/М26/М27 идут позже М20; бриф задаёт default horizon30, но не задаёт тариф/минимум/часы.
- CAT-02 требует сохранять hidden equipment links без выдачи hidden definitions владельцу.

## Decision
1. Places хранит room UUID/locationId, обязательное имя1–200 и nullable описание до10000,
   equipment IDs без дубликатов. Location/owner не переназначаются.
   Создание в private location draft допустимо; own flags/public endpoints остаются М34.
2. Rentals владеет room_settings(room_id PK, booking_horizon_days=30, timestamps).
   Нет cross-module FK/joins, фиктивных tariff/minimum/hours или локального readiness evaluator.
   М24/М26/М27 расширяют эту основу. Operations вызывает PlacesFacade и
   RentalsFacade.initializeRoom в одном WriteContext; любой отказ откатывает весь create.
3. Private/admin HTTP и точные DTO/errors — предложение1 плана М20/S01.
   Активный owner работает только со своей иерархией; admin читает также blocked/deleted
   owner данные, запись deleted запрещена. Все разрешения повторяются после write-lock.
4. Equipment меняется явными addIds/removeIds; omission сохраняет links, hidden тоже.
   Новый hidden choice запрещён, явное removal существующего выбора допускается;
   owner read содержит только visible definitions, admin read также hidden/visible.
   Hide/restore/rename меняют composition, не идентичность и не сохранённые ссылки.
5. Полный М20 принимается по isolated API/transaction/migration/restart probes и make check.
   Нет deployment, demo reset, commit/push, начала следующего пакета или новых dependencies.
   Точный scope и команды в М20/S01 приняты вместе с предложениями1–3.

## Alternatives considered
- Создать room без settings до М24 — нарушает принятый ADR0011.
- Записать фиктивный тариф/часы либо реализовать весь М24/М26/М27 раньше — расширяет задачу.
- Replace всего selection видимыми IDs — теряет hidden links при обычном сохранении.

## Consequences
- Предложения1–3 приняты владельцем до кода; модель/API реализованы в М20.
- Минимальный prerequisite устранил цикл; owned rollback и default30 подтверждены.
- Признаки публичной видимости и реальный booking/readiness проверяются поздними пакетами;
  private draft и таблица settings сами по себе не доказывают bookability.

## Acceptance
2026-11-01: предложения1–3 М20/S01 и полный пакет приняты владельцем. Прежние пометки Proposed исторические. Номер изменён с0025 на0026 из-за параллельного ADR профиля М22b; чужой ADR не менялся.

## Implementation evidence
М20: migration0007, API26/26, М16 regression19/19, два make check PASS. Поздний общий rebuild затронут параллельным media TS2416; подробности и artifacts в плане.

## Publication verification — 2026-11-02
По поручению владельца выполнен source diff review и повторный make check PASS. Историческое media TS2416 больше не блокирует общее дерево; source М20 не менялся. Commit/push main разрешены этим поручением, demo не входит.
