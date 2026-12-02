# Публичные контракты для локальной реализации MessageBox V4+

Владелец ответил «так делай что нужно» после перечисления открытых технических решений. Координатор принимает следующие направления реализации в пределах описанных карточек, применимых ADR и синтетических проверок. Точные схемы и семантику сверяют с существующими портами и записывают в квитанции карточек. Источник решения о технических деталях — координатор и исполнители в рамках поручения.

| Карточка | Вход и граница полномочий |
| --- | --- |
| MB4-052 | GET/PATCH /api/v1/platform/connectors/{provider}/{connectorId}/configuration. Проверять platform session и действующие полномочия, для записи origin и CSRF. Вход записи endpoint и expectedVersion. Выход approvedEndpoint, endpoint и configVersion. После VERSION_CONFLICT или неизвестного исхода COMMIT использовать авторизованный GET. |
| MB4-054 | POST /api/v1/conversations/resolve. Проверять текущую cookie session, origin и CSRF. Tenant берётся из контекста сервера. Типизированная адресация зависит от текущей capability аккаунта. Подтверждать текущую ACL и epoch, возвращать безопасную проекцию, сохранять границу Start и Send. |
| MB4-083 | POST /api/v1/dialog-embed/sdk-launch и POST /api/v1/dialog-embed/sdk-confirm. Integration S2S credential, запрет Cookie, раздельные dialog_sdk_launch_v1 и dialog_sdk_confirm_v1, проверка audience и origin, безопасная корреляция. Действующий D03 задаёт durable атомарную защиту jti, TTL и отказ при недоступности хранилища. |
| MB4-084 | GET/HEAD /embed/cabinet/launch?reference=<uuid> под настраиваемым точным HTTPS origin. Существующий cabinet SSO выдаёт одноразовый код в доверенный first-party поток. Owning reader проверяет reference и актуальные полномочия без consume. |
| MB4-064 | POST /api/v1/calls/media/ticket, POST /api/v1/calls/media/renew и GET /api/v1/calls/{callId}/media/ws. Ticket TTL 30 секунд, одноразовое потребление PostgreSQL, exact Origin, проверенная текущая scope и отдельный iframe purpose. Синтетический transport следует опубликованной частной границе D05. |

Порядок выдачи по DONE-зависимостям сохраняется. Подключение фактического внешнего IdP, домена или provider account относится к отдельному этапу. Боевые операции MB4-100 и MB4-103, доступ к сторонним закрытым исходникам и миграция реальных данных требуют собственных входов и допусков.
