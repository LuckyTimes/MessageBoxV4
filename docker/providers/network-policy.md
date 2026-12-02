# Сетевые профили MessageBox V4

## Владелец маршрута

Connections выбирает профиль по серверной привязке tenant, account, provider и
текущей ревизии registry. Tenant admin и owner выбирают только разрешённую
привязку своего кабинета. Platform владеет endpoint, service credentials,
tunnel, resolver и controller. Legacy company получает явное соответствие
platform profile. Диагностика возвращает безопасное состояние только по
авторизованной привязке. Для side effect D13 требует повторной проверки
authority, binding и поколения. При неопределённом исходе сверяется исходный
ключ попытки. [D02-r4](../../memory/decisions/0067-messagebox-role-scope.md) ·
[D08-r2](../../memory/decisions/0067-messagebox-provider-support.md) ·
[D13-r2](../../memory/decisions/0067-messagebox-module-boundaries.md)

| Профиль | Namespace и egress | Внутренний маршрут | Действие при сбое |
| --- | --- | --- | --- |
| Telegram | Собственный holder, `wg-tg`, атомарный `inet t107_telegram`. Из underlay разрешены только established ответы локального API. Loopback несёт локальный relay, Docker DNS блокируется перед loopback allow. | TCP 8080 по принадлежащему платформе bridge. Отдельный IPC volume для ciphertext relays и отдельные status, state и registry. | Ожидать актуального статуса Telegram и восстановления его DNS. |
| MAX | Отдельный holder, `wgmax`, `inet max_lock` с default-drop input/output/forward. На loopback разрешены только пары UDP WireGuard↔inner relay с точным fwmark или UID. | `/api/provider.sock` с выделенным SDK-owned volume, API relay читает его в своей private network. Отдельные status, IPC, state и registry. | Ожидать актуального статуса MAX, маркера изоляции и восстановления его DNS. |
| WhatsApp | Собственная граница допущенного Go runtime. | Private `/api/provider.sock`, собственный API relay, state и registry. | Вернуть unavailable до допуска account-local runtime и его readiness. |

Роли, имена status mounts и источник каждого launcher перечислены в
[network-profile.yaml](network-profile.yaml). Сопоставление опирается на
`solutions/telegram/deploy/tunnel/{compose.tunnel.yaml,gateway.py,start.py}`,
`solutions/max/{compose.yaml,network.py,deploy/tunnel/gateway.py}` и private
relay WhatsApp из корневого V3 `compose.yaml`. [Аудит CH-023](../../memory/plans/0067-messagebox-v4/audit/03-connectors.md) ·
[Адаптер WhatsApp](../../.cache/messagebox-v4/MB4-049/whatsapp-adapter-stage-a-20261128/report.md)

## Порядок для MB4-102

1. Controller сверяет project ownership, точные image/argv/mounts, роли и
   namespace membership по фактическим ресурсам своего проекта. Holder,
   gateway и inner relay принадлежат своему профилю. Инициализатор работает с
   собственным IPC без сети, с CHOWN. NET_ADMIN получает только gateway в
   namespace своего holder. Outer relay ограничен выделенным ciphertext IPC
   и одобренным фиксированным peer. Его эксплуатационное размещение у владельца.
2. Gateway устанавливает правила namespace до допуска worker/SDK, затем
   проверяет действующую конфигурацию firewall, туннель и handshake. Resolver
   идёт через тот же туннель. Публикация status происходит атомарно в выделенном
   root-owned каталоге. Worker/SDK получает его и `/etc/resolv.conf` read-only.
   Rootfs read-only, NNP включён, capabilities сняты, UID/GID соответствует
   профилю, IPv6 отключён в holder. Controller сверяет точные источники mounts,
   включая launcher, приватные state/API, registry secrets и resolver.
3. Из worker/SDK вызвать `/bin/sh /path/network-readiness.sh <telegram|max> <resolver-ipv4> <probe-fqdn>`
   непосредственно перед pinned launcher. Адрес и имя пробного DNS-запроса
   берутся из platform profile. Resolver должен содержать единственный
   утверждённый IPv4 nameserver. Gate проверяет реальное A-разрешение
   абсолютного имени через системный DNS и повторно сверяет status после
   запроса. Коды gate 0 и 78 обозначают admission и unavailable. Диагностические
   причины ограничены profile, role, mount, namespace, status и dns.
4. Telegram требует V3 status version 1, свежесть по monotonic до 8 секунд,
   совпадение inode и boot ID, неизменное поколение gateway на время DNS
   и handshake до 180 секунд с учётом возраста записи. После gate закреплённый
   `/tunnel/start.py` проверяет статус и запускает worker из `/app`.
5. MAX требует true для isolated и ready, возраст `updated_at` от 0 до 15
   секунд включительно, совпадение `network_namespace` и содержимого
   `/run/max-tunnel/isolated` с `/proc/self/ns/net`. Обязателен
   `CONNECTOR_TUNNEL_STATUS_FILE=/run/max-tunnel/status.json`. После gate
   входом для MB4-102 служит оригинал `/run/max-start.py` с фиксированной
   командой Python для `/app/service.py` и `CONNECTOR_SOCKET_PATH=/api/provider.sock`.
   Сам оригинал проверяет только изоляцию и передаёт управление команде после
   проверки. Launcher входит в исходный commit
   `c5148946340d06c9549ea3a539daab723c88fad5`, blob
   `95a6113844271b07620b58108712c645e2fbcb6e`, SHA-256
   `0b009e5631845579200a59970da331c0a119b6a4d2deedac8691585ef9f58456`.
   Контекст OCI MB4-102 использовал отдельный синтетический launcher.
   [Исходный launcher](../../.cache/messagebox-v4/MB4-055/network-profiles-stage-a-20261128/source/max/start.py) ·
   [Контекст OCI](../../.cache/messagebox-v4/MB4-102/max-runtime-package-stage-a-20261128/report.md)

При потере peer, DNS, controller или инвалидации evidence admission закрывается
при отказе проверки либо по истечении допустимой свежести. Правила ядра
сохраняют deny во время восстановления и переживают остановку gateway.
При смене holder сначала fence прежнего SDK, затем установка политики в новом
namespace и свежий status. После рестарта хоста controller закрывает прежние
status mounts до повторной аттестации. Исходный V3 systemd reconciler привязан к
V3 workspace. В V4 его роль потребляет только собственные ресурсы из проверенной
композиции. Reconnect сохраняет прежний account, auth/session, state, историю,
device identity и durable cursors. Readiness служит отдельным входом к
проверке connected и исхода операции. [OPS-017](../../memory/plans/0067-messagebox-v4/audit/05-data-operations.md) ·
[QA-039](../../memory/plans/0067-messagebox-v4/audit/07-acceptance.md)

Milestone B связывает этот вход с поколением одобренного Connections port.
Для UI-035 MB4-078 получает сами различимые состояния, capability
delivery/read/start/avatar/stories/hierarchy/history и поля журнала
level/operation/direction/outcome/code/HTTP, с refresh и pagination.
Продуктовые launcher, controller, compose и host recovery принадлежат MB4-102.
Боевые сетевые параметры, подключения и проверки у владельца.
[Карточка MB4-055](../../memory/plans/0067-messagebox-v4/tasks/MB4-055.md)
