# 0032. М18/М19 — единый редактор локации и сохранённая карта

- Status: Accepted direction by owner; implementation incomplete.
- Date: 2026-11-02.
- Authority: владелец разрешил совместный объём М18/М19, MapLibre web/api, Playwright/Chromium api и единый save поверх основы М24.
- Related: ADR0014, ADR0030, plans0016/0017.

## Decision
- География остаётся в places.location_geographies М24. Внутри JSONB хранится optional private map reference {id, sha256}; наружный geography DTO исключает его.
- GET/PUT location-editor — private owner/admin. Создание использует UUID запроса, чтобы повтор не создавал дубль; сохранение требует revision от прочитанного состояния. Ревизия вычисляется из канонизированных contracts, а не порядка JSONB ключей.
- Geo selection подписан и привязан к actor; корректировка точки не меняет город/зону. Renderer/file preparation выполняются вне DB lock; actor/access/token/revision повторно проверяются в write transaction.
- Content и geography/map reference сохраняются одной транзакцией. Existing geography PUT М24 использует тот же renderer gate. Проверка неизвестного результата commit не создаёт новую локацию с другим UUID.
- PNG сохраняется в data/location-maps через временный файл и rename. Runtime image использует отдельный Docker volume /app/data и non-root Chromium. Private GET locations/:id/map повторно проверяет доступ.
- Same geography/content-only save переиспользует карту. Snapshot comparison нормализует city/address/point; порядок JSONB ключей не вызывает render.
- Внешний renderer использует только tiles.openfreemap.org, redirect:error, последовательные запросы, максимум3000 HTTP requests/50MB/30s. HTTP Range16KB с Content-Range/If-Range проверками применяется для поддерживающих его ресурсов; диапазоны не снимают общий бюджет. Стиль может возвращать200 и по-прежнему блокироваться сетевым таймаутом.
- Approved runtime dependencies установлены из pinned catalog. Offline deploy не имел метаданных optional/transitive packages; deploy разрешено получать registry metadata, сохраняя supply-chain policies и закреплённые версии.

## Evidence and remaining gates
- Controlled API10 и browser6 PASS, typecheck/lint/config/diff PASS.
- API image build и non-root Chromium smoke PASS.
- Live renderer NOT ACCEPTED: sprite transfer stalls; ranged sprite succeeds, but style full-body timeout remains. No timeout/limit weakening.
- Orphan PNG cleanup after failed commit/crash, restart/storage lifecycle, Storybook coverage и полная live/visual приёмка ещё не завершены. Фото/B009/public М34/М40 не входят.
