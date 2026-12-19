# Транспорт MAX для MB4-102

Профиль `max-transport` в `docker/providers/runtime-compose.yaml` использует один образ для linux/amd64. Ссылка всех трёх служб — `mb4-126-max-relay@sha256:bc5ec97f511fdbdc19193b7710d48bb2794c1dbfe20eb4c47c8ad7fc06114392`. Происхождение файла и базового образа указано в [NOTICE.md](NOTICE.md).

| Служба Compose | Процесс и ресурсы |
| --- | --- |
| `max-relay-init` | Завершает подготовку выделенного пустого тома `/ipc/max112`. Проверяет его идентичность, выставляет UID/GID 65534 и режим 0700. Повторный запуск принимает уже подготовленный том. UID 0, сеть `none`, единственная capability — CHOWN. |
| `max-inner-relay` | `relay.py inner`, UID/GID 65534, в holder MAX вместе с gateway и SDK. Принимает UDP на loopback от локального WireGuard и передаёт шифротекст внешней роли через пару UNIX datagram sockets. |
| `max-outer-relay` | `relay.py outer`, UID/GID 65534, в отдельном underlay namespace. Пересылает шифротекст между той же парой sockets и единственным UDP peer, закреплённым в исходнике. |

У обеих транспортных ролей read-only rootfs, NNP, сняты все capabilities. Их единственный проектный mount — именованный том шифротекста. Перед открытием сокетов entry point сверяет `st_dev:st_ino` корня тома и собственный `/proc/self/ns/net` с заданной парой различных namespace. Штатный SDK `max-local` использует `mb4-102-max@sha256:472c266736f46e8606807d9863cd61e37bfa5af3600125284474c10f132d2e87`, UID/GID 65532, собственные state/API и pre-exec барьер MB4-055.

## Ресурсы от Platform и Connections

Для допущенной MB4-124 организации, аккаунта, поколения и конкретной lifecycle-операции MB4-102 сверяет текущий инвентарь под блокировкой. Переменные ниже передаёт контроллер по результату этой сверки.

| Вход Compose | Какой ресурс сверить |
| --- | --- |
| `MB4_MAX_HOLDER`, `MB4_MAX_INNER_NETNS` | Полный ID текущего holder MAX и его наблюдаемый `net:[inode]`. В том же namespace gateway устанавливает профиль `max_lock` и обслуживает `wgmax`. Идентичность holder, его поколения и gateway принадлежит аккаунту. |
| `MB4_MAX_OUTER_HOLDER`, `MB4_MAX_OUTER_NETNS` | Полный ID отдельного holder для outer, его `net:[inode]` и выделенный underlay с правилами на закреплённый ciphertext peer. |
| `MB4_MAX_RELAY_IPC`, `MB4_MAX_RELAY_IPC_ID` | Выделенный этому поколению локальный Docker volume и `st_dev:st_ino` его корня, наблюдаемые в контейнере с этим именованным томом в точке `/ipc/max112`. Platform сверяет владельца, драйвер, параметры и всех потребителей тома. |
| `MB4_MAX_STATUS`, `MB4_MAX_RESOLVER` | Status volume текущего gateway с маркером изоляции и утверждённый resolver через WireGuard. SDK получает status и файл resolver read-only. |
| Прочие входы SDK и gateway | Собственные state и API volumes, приватные socket и service registry с ревизией, конфигурация gateway с закреплённым peer, ссылка на приватный tunnel key. У Telegram свои holder, профиль, IPC и status. |

После установки закрывающих сетевых правил контроллер запускает `max-inner-relay` и `max-outer-relay` из файла `docker/providers/runtime-compose.yaml`. Compose сначала выполняет `max-relay-init`. Когда gateway подтвердит изоляцию и handshake, `max-local` проверяет статус, namespace и DNS перед запуском. При отзыве допуска или изменении поколения MB4-102 отвечает за остановку прежних процессов и проверку нового комплекта ресурсов. Имена, переменные и идентификаторы файловой системы сами по себе не удостоверяют принадлежность аккаунту.

## Проверка на local

Из `prog/` выполнить `make mb4-max-relay-verify`. Для отдельной сборки служит `make mb4-max-relay-build MB4_MAX_RELAY_OUTPUT=<каталог-сборки>`. Входами служат экспорт MB4-102 и локальный OCI layout D09. Стенд также использует закреплённые инструменты сетевого профиля и исходник gateway MB4-055. Образы SDK MAX и Telegram должны быть загружены из принятой поставки MB4-102.

Верификатор создаёт отдельную папку `verify.*` под `.cache/messagebox-v4/MB4-126/` или каталогом запуска, заданным через `MB4_MAX_RELAY_OUTPUT`. В ней остаются OCI, метаданные сборки, отказы и счётчики ядра. Синтетический peer владеет фиксированным адресом только в своей изолированной сети. Ключи пары WireGuard генерируются в контейнерах и живут в tmpfs. Два фиксированных read-only файла SDK содержат синтетический registry и resolver. После проверки Docker-контейнеры, сети и тома стенда удаляются.
