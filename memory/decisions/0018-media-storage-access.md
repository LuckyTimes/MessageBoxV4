# 0018. Медиа: private storage, проверка содержимого и доступ

- Status: Accepted
- Accepted: 2026-11-01 — владелец ответил «хорошо делай» после пояснения уточнений.
- Date: 2026-11-01
- Supersedes: —
- Task: [М14 / 0012](../plans/0012-m14-media.md), S01.
- Related: [0011](0011-domain-boundaries.md), [0012](0012-booking-transactions.md), [0014](0014-geography-static-map.md), [0017](0017-accounts-auth.md).

## Context

PLC-05 требует 5 MB на файл, 5 фотографий на каждый объект хозяина и 20 файлов на профиль мастера. ADR0011 сохраняет выбранные IDs/порядок/обложку в places/practitioners, а storage и upload metadata — в media. ADR0012 запрещает файловую работу под общим DB lock.

В dev есть project bind mount, demo удаляет API mounts через `!reset []`. `demo-audit` требует ноль mounts API/web; его нужно уточнить вместе с media volume. API runtime работает от node, dev — от HOST_UID/HOST_GID. М09 реализован частично (S02/S03), М10 и предметные consumers ещё не готовы.

## Decision

### 1. Форматы и ограничения

- 5 MB = 5 000 000 байт исходного файла включительно. Счётчик реальных bytes останавливает поток на первом превышении; Content-Length не считается доказательством. Пустой файл отклоняется.
- Фотографии: JPEG, PNG, WebP, только неподвижное изображение. Сертификаты мастера: те же изображения либо PDF. SVG, GIF, HEIC, архивы, HTML, анимированные изображения не входят в allowlist этого предложения.
- Изображение полностью декодировать и заново кодировать в соответствующий разрешённый формат без исходных метаданных; одного magic number недостаточно. Проверить соответствие заявленного MIME, разрешённого расширения и декодированного формата. Клиентское имя никогда не участвует в storage path.
- Предлагаемые технические пределы обработки: 40 000 000 пикселей, 10 секунд на файл, два выполняющихся validation jobs на API process без неограниченной очереди; при занятом обработчике 429 MEDIA_BUSY. Это новые ограничения, требующие принятия, а не уже утверждённые требования брифа.
- PDF: структурная проверка парсером, без выполнения содержимого и без серверного рендера. Отклонять encrypted PDF, повреждённую структуру, JavaScript/actions, embedded files и внешние действия. Проверять разобранный граф объектов, включая compressed objects; поиск строк по bytes недостаточен.
- Не обещать антивирусную проверку или полную безопасность PDF. Выдавать PDF только как attachment, с nosniff и no-store. Если выбранный валидатор не позволяет доказать описанные отказы на fixtures, PDF endpoint не открывать и ADR уточнить.
- Кандидаты реализации: sharp для изображений, qpdf для структурного разбора PDF. Это предложение новых npm/system dependencies, не разрешение их установить. S05a обязан подтвердить поддерживаемые версии, API, лицензию и совместимость с текущими Node/образами по официальной документации/типам, зафиксировать точные версии и lock. Не писать собственный image/PDF parser.
- Первичные источники для проверки: https://sharp.pixelplumbing.com/api-constructor/ и https://qpdf.readthedocs.io/en/stable/cli.html. Попытка доступа к первому с local в S01 завершилась Connection reset by peer; содержимое источников и возможности кандидатов в этом запуске НЕ подтверждены.

### 2. Хранилище и сохранность

Использовать один Docker named volume `media-data` выбранного Compose-проекта, смонтированный в API как `/var/lib/takeroom/media` в dev и demo. Это ресурс существующего проекта; не новая служба/облако. Пути staging/objects находятся на одном filesystem. Нет nginx alias, static middleware, public bucket или прямого storage URL.

`MEDIA_ROOT` — единственная новая env-настройка, значение по умолчанию указанное выше; валидируется как абсолютный каталог. Storage key генерирует сервер (UUID), не клиент. Не следовать symlink и не принимать pathname от HTTP. Файлы 0600, каталоги 0700; API runtime запускается с HOST_UID/HOST_GID, совпадающими с dev. Инициализация volume отдельной Make-целью проверяет владельца и устанавливает права только пустого/принадлежащего media ресурса; не делать рекурсивный chown чужих данных. При несовместимом UID или ресурсе — явный отказ.

Demo overlay сохраняет только этот mount API, web остаётся без mounts. `demo-audit` проверяет точные volume/destination/RW и non-root, запрещает прочие mounts; DB volume и Compose project name не меняются. Сохранность означает restart/recreate на том же ресурсе, не backup или восстановление после потери диска.

### 3. Lifecycle и атомарность

Metadata: id, ownerAccountId, targetKind (holding/location/room/practitioner), targetId, purpose (photo/certificate/map), state, storageKey, originalBytes, storedBytes, verifiedMime, sha256, createdAt, targetRevisionAtPreparation. Без SQL FK к чужим схемам. Map разрешён только внутреннему М19, не multipart-параметром пользователя.

1. Operations проверяет текущий actor и право редактировать target до тяжёлой обработки.
2. Bytes принимаются в private staging, проверяются/нормализуются вне DB transaction. Запись завершается и fsync выполняется до rename в immutable objects; fsync каталога до DB commit. Все эти файлы остаются private.
3. В короткой UoW.run после общего lock operations повторно проверяет actor, target ownership/revision через фасады; media записывает staged metadata только для готового immutable объекта. После commit POST возвращает ID. При неизвестном commit outcome файл не удаляется автоматически.
4. Привязка — отдельная предметная операция consumer: в одном UoW.run повторить auth/ownership/revision, проверить staged owner/target/purpose и итоговую квоту, обновить metadata state=attached и выбранные IDs consumer. Никаких filesystem/network операций под lock. Повтор уже завершённой той же привязки не добавляет второй файл; иной target отклоняется.
5. Замена в consumer — атомарная замена набора IDs: старый attached становится retired, новый staged — attached. Проверять число результирующих активных ссылок, не временную сумму old+new. Ошибка сохраняет прежнюю ссылку/bytes.
6. Discard staged: под lock state=discarded; bytes не удалять синхронно. Нельзя discard attached. Attached unlink принадлежит consumer; после unlink state=retired.
7. Retired/discarded bytes автоматически не удалять. Автоматическую периодическую GC в М14 не вводить; это цена безопасного восстановления после неизвестного commit. Незарегистрированные staging/orphan files private и не выдаются. Очистка — отдельная явно запрошенная операция после доказательства отсутствия ссылок, а не возрастной cron.

Staged uploads не считаются опубликованными фотографиями и не дают готовой ссылки. 5/20 — квота активного результирующего набора consumer; ограничения свободного диска и 429/ошибки записи не выдавать за продуктовую квоту. Накопление непривязанных файлов остаётся известной эксплуатационной ценой этого решения.

### 4. Доступ и границы модулей

Operations владеет HTTP use cases, обращается к Accounts/Places/Practitioners/Media через public facades; media не импортирует operations или другие предметные модули. Поэтому защищённый HTTP controller находится в operations, а не в media с обратным импортом.

Для каждой выдачи operations в одном UoW.read получает актуальные session/account, связь media с target и effective visibility. Media возвращает metadata/stream только по внутреннему разрешённому контексту; HTTP не может передать access grant. UUID не является разрешением.

- Staged — только uploader либо действующий admin.
- Attached — public только при effective visibility target; иначе только действующий владелец/admin и отдельно утверждённые сценарии доступа. Участие в бронировании само по себе не даёт доступ к hidden photos/certificates.
- Retired/discarded — HTTP выдачи нет.
- До реализации настоящего access consumer доступ закрыт; запрет подставлять always-visible или доверять ownership из DTO.
- Все ответы файлов, включая public: Cache-Control: no-store, X-Content-Type-Options: nosniff. Изображения inline; PDF attachment. Проверка доступа предшествует conditional/range обработке; в первой реализации partial/range и 304 не поддерживаются.
- После hide новый GET не возвращает bytes. Уже скачанный файл или начатый ответ отозвать нельзя; бесконечного обещания удаления клиентских копий нет.

### 5. Предложенный HTTP контракт

Исключение к JSON-only для binary transfer явно ограничено следующими маршрутами; metadata/errors остаются JSON и Zod contracts.

| Route                            | Input                                                                                            | Success                                                      | Отказы                                                                                                                                     |
| -------------------------------- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------ |
| POST /api/v1/media/uploads       | multipart: ровно один file; targetKind, targetId UUID, targetRevision, purpose photo/certificate | 201: id UUID, state staged, mime, originalBytes, storedBytes | 400 malformed/empty; 401 session; 403 Origin/header; 404 target недоступен; 409 revision; 413 размер; 415 формат; 422 содержимое; 429 busy |
| GET /api/v1/media/:id            | UUID path; cookie для private                                                                    | 200 binary, проверенные MIME/длина                           | 400 invalid UUID; 404 absent/denied/discarded/retired; 503 storage unavailable                                                             |
| DELETE /api/v1/media/uploads/:id | UUID path, только staged uploader/admin                                                          | 204; повтор discarded тем же actor также 204                 | 401 session; 403 CSRF; 404 absent/denied; 409 attached                                                                                     |

Изменяющие запросы выполняют Origin + X-TakeRoom-Request + session проверки ADR0017 до чтения файла и повторную проверку actor внутри transaction. Multipart поля валидируются до обработки bytes; payload с лишними файлами/полями отклоняется. Ошибки не раскрывают paths/чужие metadata. Не отдавать успех до завершения commit; storage failure — 503 MEDIA_STORAGE_UNAVAILABLE.

Универсального HTTP finalize нет: выбранные IDs изменяются через предметные endpoints М17/М19/М21/М22b. MediaFacade предлагает prepare, attach, retire, discard и permitted read; write методы требуют существующий WriteContext, read методы — TransactionContext. Квоты проверяются по metadata media в том же write context, предметные IDs изменяются consumer в этой же транзакции.

### 6. Карта и потребители

Map М19 — server-generated PNG 800×450 с attribution по ADR0014; отдельный purpose=map и одна текущая ревизия на location. Карта не занимает одно из пяти фото. Original upload limit относится к загруженным пользователем файлам; map проходит внутреннюю проверку PNG/размеров/hash по ADR0014 и не доступна для произвольной загрузки.

Places остаётся владельцем order/cover; при удалении cover конкретное UI/API решение принимается в М17/М19/М21. Media обеспечивает атомарность результирующего набора и не выбирает новое cover. Practitioner-specific порядок/основное фото — М22b.

## Alternatives considered

- Bind mount проекта в demo — раскрывает исходники; volume ограничивает поверхность доступа.
- Cloud/CDN — новые сервисы без необходимости для текущего scope.
- Static URLs/долгий public cache — обход отзыва видимости.
- Filesystem IO внутри write-lock — противоречит ADR0012.
- Автоматическое удаление по таймеру после ошибки — риск потери файла при неизвестном commit outcome.
- Собственный parser или доверие одному MIME/signature — не доказывает корректность содержимого.

## Consequences

Потребуются утверждение новых API/config/dependencies и проверки реальных consumers. Binary HTTP уточняет исключение к architecture rule; решение действует только для media. Никакие зависимости в S01 не установлены.

S01 считается завершённым только после Accepted ADR и принятого уточнённого ExecPlan. Сейчас подготовлено предложение; реализация S02+ не начата. Проверка candidates в S05a остаётся техническим gate: при несовместимости не заменять библиотеку молча.

## Acceptance

2026-11-01: владелец принял объяснённые уточнения ответом «хорошо делай» и разрешил следующий этап. Предложения этого ADR приняты; исторические формулировки об ожидании выше описывают S01. Технический gate S05a для версий/API/совместимости sharp/qpdf сохраняется; установка кандидатов в S01b не выполняется.

## М22b compatibility evidence — 2026-11-01
Tools: installed sharp0.35.5 (Apache-2.0, Node>=20.9), actual libvips8.18.7, qpdf12.2.0 (Debian12.2.0-1); Docker tools build/install PASS. CLI JSON exposes parsed active objects including compressed objects; research fixture/results stay .cache/m22b/validator-research.{mjs,json}. Valid two-frame APNG is reported by sharp as plain PNG without animation metadata, so full reject-animated policy is not proven. Owner explicitly declined additional file-type22.3.0 and chose media blocked. No custom image parser or validation bypass added. Runtime API image/content/lifecycle/all-target/public verification not performed; S05a/full foundation remain blocked.
