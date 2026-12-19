# MB4-057 · Направленная матрица возможностей

## Итог D08-r2 · 12 декабря 2026

**DONE на синтетических данных.** Проверено поведение во всех 365 ячейках для 187 возможностей. К 329 ранее принятым результатам добавлены 36. Открытых локальных ячеек нет. Боевые проверки остаются у владельца, **NOT_RUN**.

[Матрица и доказательства](capability-matrix-evidence.json) · [Реестр для MB4-066 и MB4-098](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/MB4-057-handoff.json) · [Команды, коды и хеши](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/MB4-057-final.json) · [Версии входов](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/verified-inputs.json)

| Провайдер | true | false | unknown | Проверено |
| --- | ---: | ---: | ---: | ---: |
| telegram | 43 | 59 | 21 | 123 |
| whatsapp | 55 | 45 | 14 | 114 |
| max | 59 | 45 | 24 | 128 |
| **Всего** | **157** | **149** | **59** | **365** |

Поддержка в таблице следует [решению D08-r2](../../memory/plans/0067-messagebox-v4/decision-records/provider-support.md). Для true указано наблюдаемое поведение в разрешённой области. Для false проверены запрет, предел операции или представление неподдерживаемого содержимого. При unknown сохраняется неопределённость. Проверенный отказ или запасной вариант отображения не повышает поддержку. Доступ конкретного пользователя, готовность аккаунта и исход действия проверяются отдельно.

### Что изменилось в 36 ячейках

| Основание | Ячеек | Наблюдение |
| --- | ---: | --- |
| [MB4-046](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-046-orca-20261212-12d6c084937a.json) · CAP-005 | 1 | Во время ожидания QR WhatsApp отклонил оба варианта ввода с HTTP 409. Состояние не изменилось, обращений к провайдеру нет. |
| [MB4-102](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-102-orca-20261212-208bbcd32244.json) · сообщения | 16 | Подтверждены авторы и эхо Telegram, личные и групповые адреса WhatsApp, виды содержимого и обе ветви CAP-018. Повтор страницы не дублировал сообщения. Чужой тенант получил 404. |
| [MB4-102](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-102-orca-20261212-208bbcd32244.json) · CAP-152, CAP-154 | 2 | На локальном стенде проверены ABI, трафик через изолированные сетевые профили Telegram и MAX, остановка при сбое и восстановление. |
| [MB4-128](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-128-orca-20261212-d653ac5f9a33.json) и [MB4-063](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-063-orca-20261212-9e3a29fe931b.json) · CAP-167–169 | 3 | До захвата у читателя есть входящая строка с id=null и нет управляющего объекта. После захвата доступны только сведения о звонке. Шесть команд читателя и другой вкладки отклонены для каждого провайдера. |
| [MB4-086](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-086-cap108-20261212-9a93edaecad0.json) и [MB4-131](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-131-orca-20261212-e47f9d8dca0b.json) · CAP-108 | 1 | В Chromium проверены восемь исходов. Видны отдельные group и channel. Один POST открыл канал. После потери ответа состояние прочитано с 200. Ревизии при открытии и возврате 1 → 2 → 3. Чужая область, старая ревизия и смена членства не дали переходов. |
| [MB4-064](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-064-orca-20261212-50ba2f39073a.json) · видео | 13 | Проверены конкретные отказы SDK и адаптеров без сигнализации и новых звонков. Четыре проверки WhatsApp дополнительно прошли на исходниках нового образа MB4-131 после побайтового сравнения бинарных файлов. |

**CAP-018 остаётся unknown.** У синтетического newsletter с совпавшими идентификаторами и положительным server_id история сохранила channel. При отсутствии server_id тип остался unknown. Открытие известного дочернего канала в CAP-108 не даёт гарантии доставки произвольного сообщения. В CAP-108 использованы восемь проверок канала из MB4-086. В [текущем тесте чтения](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/r1/community-dialog-reader.json) доступ ограничен разрешённой дочерней беседой, поздняя запись после архивирования отклонена. Остальная работа над страницей MB4-086 оценивается отдельно.

**Calls.** [Чтение и подсказки](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/r1/views.json) подтверждены для каждого из трёх провайдеров. У читателя с пустым выбором отправки флаги mine и can_claim ложны. В [проверке CAP-187](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-063-orca-20261212-9e3a29fe931b.json) при потере связи коннектора и при недоступности аккаунта MAX только прежний владелец видит тот же объект для завершения. Новый вызов и ответ запрещены. [Контрольный прогон](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/r1/calls-observed.json) проверил продление, завершение и отсутствие такого исключения у Telegram и WhatsApp. Для всех 18 вариантов видео есть отдельный отказ HTTP 400 на входе. После обновления WhatsApp в шести нативных проверках видео не возникло сигналов и вызовов. В [дополнительной проверке](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/native/retained-wa.log) также сохранены сообщения при отключении звонков и защита голосовых данных после перезапуска.

### Как воспроизвести и читать результат

1. Открыть раздел `finalD08` в [JSON](capability-matrix-evidence.json). Он содержит исходные квитанции, текущие отчёты и разницу по версиям. В каждой ячейке раздел `finalD08` содержит наблюдение, уровень проверки и указатель на доказательство. Поле inheritedFrom указывает на срез этой же ячейки. Датированные срезы и initialAcceptance сохраняют историю предыдущих проверок.
2. Сверить поле v3.preservationSupport и проекцию v4.observed. В [отчёте Vitest](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/r1/capability-matrix.json) прошли 329 именных проекций и 36 дополнительных проверок. Среди них 24 проверки состояний и направлений, три варианта legacy, три ограничения поддержки, три проверки истории и три сбоя с восстановлением. Для 36 ячеек полномочий приложения поле провайдера неприменимо. Поведение всех 365 ячеек учитывается самостоятельно.
3. Проверить [историю и ACK](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/r1/readback.json) по 153 сообщениям, включая 25 свежих входов. Указатель index выбирает страницу, message выбирает запись на странице. Варианты typedControl проверяют типизированный вход. У WhatsApp исходная квитанция MB4-102 содержит версию на момент передачи. Для 18 событий добавлена ссылка на конкретную запись входной страницы MB4-131. Поле roleSource отличает зафиксированную роль от функционального контекста профиля.
4. Для повторения использовать команды Make/Docker из квитанции на local с отдельным именем запуска, PostgreSQL 18.6 и 108 миграциями 052_003. Профиль не публикует порты. Точные исходники тестов и логи находятся рядом с квитанцией. [Проверка PROG после параллельных изменений](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/gates/delta-check.log) и [проверка спецификации](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/gates/mb4057-spec-quality.log) завершились с кодом 0. В [указателе прежних проверок](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/history.json) 333 ссылки на 22 источника для 156 ячеек. В отчёте от 7 декабря было 362 теста. Все 329 именных проекций сохранились в текущем профиле.

Для отправки и локального чтения недоставало архивных файлов допуска. Для отправки подключено приложение проверки политик MB4-086. Оно использует AppModule, контролируемый ответ о поддержке и выключенный обработчик внешней отправки. В изолированных профилях подключены [проверки текущей схемы](../../.cache/messagebox-v4/MB4-057/d08-final-20261212/stand-verified.json). Сверены идентификатор запуска, права, 108 записей журнала миграций и 83 таблицы. Для чтения дополнительно сверены 3 671 файл до и после теста. Все 23 проверки отправки и 7 проверок чтения выполнены без правок спецификаций или продукта. Первые попытки остановились до выполнения сценариев и в итоговый счёт не входят.

**Передача.** MB4-066 получает точные операции Media, community и Calls, направления, права и границы эффектов. MB4-098 получает все ключи, V3 SHA, ссылки на источники, наблюдения и открытые внешние проверки. Реальные аккаунты и подключения, доставка, фактическое прочтение, разговор с участником и переход на production остаются у владельца.

<details>
<summary>Все 365 ячеек D08-r2</summary>

В колонке «Проекция» прочерк означает полномочие приложения. Строка «нет оси» обозначает операцию без типа чата или направления. Источник указывает на профильную карточку для 36 переданных случаев или на принятый срез в JSON.

| CAP | Провайдер | Тип чата | Направление | Операция | D08 | Проекция | Наблюдаемый исход | Источник |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| CAP-001 | telegram | нет оси | нет оси | auth.qr | true | PASS | попытки входа разделены | operations20261212 |
| CAP-002 | whatsapp | нет оси | нет оси | auth.qr | true | PASS | попытки входа разделены | operations20261212 |
| CAP-003 | max | нет оси | нет оси | auth.qr | true | PASS | попытки входа разделены | operations20261212 |
| CAP-004 | telegram | нет оси | нет оси | auth.credentials | true | PASS | авторизация своей попытки | operations20261212 |
| CAP-005 | whatsapp | нет оси | нет оси | auth.credentials | false | PASS | 409, QR сохранён | MB4-046 |
| CAP-006 | max | нет оси | нет оси | auth.credentials | true | PASS | авторизация своей попытки | operations20261212 |
| CAP-007 | telegram | нет оси | нет оси | account.saved_session_recovery | true | PASS | восстановлено один раз | operations20261212 |
| CAP-008 | whatsapp | нет оси | нет оси | account.saved_session_recovery | true | PASS | восстановлено один раз | operations20261212 |
| CAP-009 | max | нет оси | нет оси | account.saved_session_recovery | true | PASS | восстановлено один раз | operations20261212 |
| CAP-010 | telegram | direct | outgoing | resolve.phone | true | PASS | поиск без отправки | continuation20261207 |
| CAP-010 | telegram | direct | outgoing | conversation.start_direct | true | PASS | поиск без отправки | continuation20261207 |
| CAP-011 | whatsapp | direct | outgoing | resolve.phone | true | PASS | поиск без отправки | continuation20261207 |
| CAP-011 | whatsapp | direct | outgoing | conversation.start_direct | true | PASS | поиск без отправки | continuation20261207 |
| CAP-012 | max | direct | outgoing | resolve.phone | true | PASS | поиск без отправки | continuation20261207 |
| CAP-012 | max | direct | outgoing | conversation.start_direct | true | PASS | поиск без отправки | continuation20261207 |
| CAP-013 | telegram | direct | outgoing | resolve.username | true | PASS | поиск без отправки | continuation20261207 |
| CAP-014 | whatsapp | direct | outgoing | resolve.username | false | PASS | операция недоступна | continuation20261207 |
| CAP-015 | max | direct | outgoing | resolve.username | false | PASS | операция недоступна | continuation20261207 |
| CAP-016 | telegram | direct | incoming | message.text | true | PASS | содержимое принято | operations20261212 |
| CAP-016 | telegram | group | incoming | message.text | true | PASS | содержимое принято | MB4-102 |
| CAP-016 | telegram | channel | incoming | message.text | true | PASS | содержимое принято | MB4-102 |
| CAP-017 | whatsapp | direct | incoming | message.text | true | PASS | содержимое принято | MB4-102 |
| CAP-017 | whatsapp | group | incoming | message.text | true | PASS | содержимое принято | MB4-102 |
| CAP-018 | whatsapp | channel | incoming | conversation.envelope | unknown | PASS | channel либо unknown | MB4-102 |
| CAP-019 | max | direct | incoming | message.text | true | PASS | содержимое принято | operations20261212 |
| CAP-019 | max | group | incoming | message.text | true | PASS | содержимое принято | operations20261212 |
| CAP-019 | max | channel | incoming | message.text | true | PASS | содержимое принято | operations20261212 |
| CAP-020 | telegram | direct | outgoing | message.text | true | PASS | разрешено в пределах лимитов | continuation20261207 |
| CAP-021 | whatsapp | direct | outgoing | message.text | true | PASS | разрешено в пределах лимитов | continuation20261207 |
| CAP-022 | max | direct | outgoing | message.text | true | PASS | разрешено в пределах лимитов | continuation20261207 |
| CAP-023 | telegram | group | outgoing | message.text | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-023 | telegram | channel | outgoing | message.text | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-024 | whatsapp | group | outgoing | message.text | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-024 | whatsapp | channel | outgoing | message.text | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-025 | max | group | outgoing | message.text | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-025 | max | channel | outgoing | message.text | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-026 | telegram | direct | outgoing | message.document | true | PASS | разрешено в пределах лимитов | continuation20261207 |
| CAP-027 | whatsapp | direct | outgoing | message.document | true | PASS | разрешено в пределах лимитов | continuation20261207 |
| CAP-028 | max | direct | outgoing | message.document | true | PASS | разрешено в пределах лимитов | continuation20261207 |
| CAP-029 | telegram | direct | outgoing | message.voice | true | PASS | разрешено в пределах лимитов | continuation20261207 |
| CAP-030 | whatsapp | direct | outgoing | message.voice | true | PASS | разрешено в пределах лимитов | repeat20261211 |
| CAP-031 | max | direct | outgoing | message.voice | true | PASS | разрешено в пределах лимитов | continuation20261207 |
| CAP-032 | telegram | group | outgoing | message.document | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-032 | telegram | channel | outgoing | message.document | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-033 | whatsapp | group | outgoing | message.document | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-033 | whatsapp | channel | outgoing | message.document | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-034 | max | group | outgoing | message.document | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-034 | max | channel | outgoing | message.document | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-035 | telegram | group | outgoing | message.voice | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-035 | telegram | channel | outgoing | message.voice | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-036 | whatsapp | group | outgoing | message.voice | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-036 | whatsapp | channel | outgoing | message.voice | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-037 | max | group | outgoing | message.voice | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-037 | max | channel | outgoing | message.voice | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-038 | telegram | direct | incoming | message.document | true | PASS | содержимое принято | operations20261212 |
| CAP-038 | telegram | group | incoming | message.document | true | PASS | содержимое принято | operations20261212 |
| CAP-038 | telegram | channel | incoming | message.document | true | PASS | содержимое принято | operations20261212 |
| CAP-039 | whatsapp | direct | incoming | message.document | true | PASS | содержимое принято | MB4-102 |
| CAP-039 | whatsapp | group | incoming | message.document | true | PASS | содержимое принято | MB4-102 |
| CAP-040 | max | direct | incoming | message.document | true | PASS | содержимое принято | operations20261212 |
| CAP-040 | max | group | incoming | message.document | true | PASS | содержимое принято | operations20261212 |
| CAP-040 | max | channel | incoming | message.document | true | PASS | содержимое принято | operations20261212 |
| CAP-041 | telegram | direct | incoming | message.voice | true | PASS | содержимое принято | operations20261212 |
| CAP-041 | telegram | group | incoming | message.voice | true | PASS | содержимое принято | operations20261212 |
| CAP-041 | telegram | channel | incoming | message.voice | true | PASS | содержимое принято | operations20261212 |
| CAP-042 | whatsapp | direct | incoming | message.voice | true | PASS | содержимое принято | MB4-102 |
| CAP-042 | whatsapp | group | incoming | message.voice | true | PASS | содержимое принято | MB4-102 |
| CAP-043 | max | direct | incoming | message.voice | unknown | PASS | сохранено как аудио | operations20261212 |
| CAP-043 | max | group | incoming | message.voice | unknown | PASS | сохранено как аудио | operations20261212 |
| CAP-043 | max | channel | incoming | message.voice | unknown | PASS | сохранено как аудио | operations20261212 |
| CAP-044 | telegram | direct | incoming | message.audio | unknown | PASS | сохранено как документ | repeat20261211 |
| CAP-044 | telegram | group | incoming | message.audio | unknown | PASS | сохранено как документ | operations20261212 |
| CAP-044 | telegram | channel | incoming | message.audio | unknown | PASS | сохранено как документ | operations20261212 |
| CAP-045 | whatsapp | direct | incoming | message.audio | true | PASS | содержимое принято | repeat20261211 |
| CAP-045 | whatsapp | group | incoming | message.audio | true | PASS | содержимое принято | MB4-102 |
| CAP-046 | max | direct | incoming | message.audio | true | PASS | содержимое принято | repeat20261211 |
| CAP-046 | max | group | incoming | message.audio | true | PASS | содержимое принято | operations20261212 |
| CAP-046 | max | channel | incoming | message.audio | true | PASS | содержимое принято | operations20261212 |
| CAP-047 | telegram | direct | incoming | message.image | false | PASS | показано как unsupported | operations20261212 |
| CAP-047 | telegram | group | incoming | message.image | false | PASS | показано как unsupported | operations20261212 |
| CAP-047 | telegram | channel | incoming | message.image | false | PASS | показано как unsupported | operations20261212 |
| CAP-048 | whatsapp | direct | incoming | message.image | true | PASS | содержимое принято | repeat20261211 |
| CAP-048 | whatsapp | group | incoming | message.image | true | PASS | содержимое принято | MB4-102 |
| CAP-049 | max | direct | incoming | message.image | true | PASS | содержимое принято | repeat20261211 |
| CAP-049 | max | group | incoming | message.image | true | PASS | содержимое принято | operations20261212 |
| CAP-049 | max | channel | incoming | message.image | true | PASS | содержимое принято | operations20261212 |
| CAP-050 | telegram | direct | incoming | message.video | unknown | PASS | сохранено как документ | operations20261212 |
| CAP-050 | telegram | group | incoming | message.video | unknown | PASS | сохранено как документ | operations20261212 |
| CAP-050 | telegram | channel | incoming | message.video | unknown | PASS | сохранено как документ | operations20261212 |
| CAP-051 | whatsapp | direct | incoming | message.video | true | PASS | содержимое принято | repeat20261211 |
| CAP-051 | whatsapp | group | incoming | message.video | true | PASS | содержимое принято | MB4-102 |
| CAP-052 | max | direct | incoming | message.video | true | PASS | содержимое принято | repeat20261211 |
| CAP-052 | max | group | incoming | message.video | true | PASS | содержимое принято | operations20261212 |
| CAP-052 | max | channel | incoming | message.video | true | PASS | содержимое принято | operations20261212 |
| CAP-053 | telegram | direct | incoming | message.sticker | true | PASS | содержимое принято | repeat20261211 |
| CAP-053 | telegram | group | incoming | message.sticker | true | PASS | содержимое принято | operations20261212 |
| CAP-053 | telegram | channel | incoming | message.sticker | true | PASS | содержимое принято | operations20261212 |
| CAP-054 | whatsapp | direct | incoming | message.sticker | true | PASS | содержимое принято | repeat20261211 |
| CAP-054 | whatsapp | group | incoming | message.sticker | true | PASS | содержимое принято | MB4-102 |
| CAP-055 | max | direct | incoming | message.sticker | true | PASS | содержимое принято | operations20261212 |
| CAP-055 | max | group | incoming | message.sticker | true | PASS | содержимое принято | operations20261212 |
| CAP-055 | max | channel | incoming | message.sticker | true | PASS | содержимое принято | operations20261212 |
| CAP-056 | telegram | direct | incoming | message.poll | false | PASS | показано как unsupported | operations20261212 |
| CAP-056 | telegram | group | incoming | message.poll | false | PASS | показано как unsupported | operations20261212 |
| CAP-056 | telegram | channel | incoming | message.poll | false | PASS | показано как unsupported | operations20261212 |
| CAP-057 | whatsapp | direct | incoming | message.poll | true | PASS | содержимое принято | repeat20261211 |
| CAP-057 | whatsapp | group | incoming | message.poll | true | PASS | содержимое принято | MB4-102 |
| CAP-058 | max | direct | incoming | message.poll | true | PASS | содержимое принято | repeat20261211 |
| CAP-058 | max | group | incoming | message.poll | true | PASS | содержимое принято | operations20261212 |
| CAP-058 | max | channel | incoming | message.poll | true | PASS | содержимое принято | operations20261212 |
| CAP-059 | telegram | direct | incoming | message.contacts | false | PASS | показано как unsupported | operations20261212 |
| CAP-059 | telegram | group | incoming | message.contacts | false | PASS | показано как unsupported | operations20261212 |
| CAP-059 | telegram | channel | incoming | message.contacts | false | PASS | показано как unsupported | operations20261212 |
| CAP-060 | whatsapp | direct | incoming | message.contacts | true | PASS | содержимое принято | repeat20261211 |
| CAP-060 | whatsapp | group | incoming | message.contacts | true | PASS | содержимое принято | MB4-102 |
| CAP-061 | max | direct | incoming | message.contacts | true | PASS | содержимое принято | repeat20261211 |
| CAP-061 | max | group | incoming | message.contacts | true | PASS | содержимое принято | operations20261212 |
| CAP-061 | max | channel | incoming | message.contacts | true | PASS | содержимое принято | operations20261212 |
| CAP-062 | telegram | direct | incoming | message.location_static | false | PASS | показано как unsupported | operations20261212 |
| CAP-062 | telegram | group | incoming | message.location_static | false | PASS | показано как unsupported | operations20261212 |
| CAP-062 | telegram | channel | incoming | message.location_static | false | PASS | показано как unsupported | operations20261212 |
| CAP-063 | whatsapp | direct | incoming | message.location_static | true | PASS | содержимое принято | repeat20261211 |
| CAP-063 | whatsapp | group | incoming | message.location_static | true | PASS | содержимое принято | MB4-102 |
| CAP-064 | max | direct | incoming | message.location_static | unknown | PASS | показано как unsupported | operations20261212 |
| CAP-064 | max | group | incoming | message.location_static | unknown | PASS | показано как unsupported | operations20261212 |
| CAP-064 | max | channel | incoming | message.location_static | unknown | PASS | показано как unsupported | operations20261212 |
| CAP-065 | telegram | direct | incoming | message.location_live | false | PASS | показано как unsupported | operations20261212 |
| CAP-065 | telegram | group | incoming | message.location_live | false | PASS | показано как unsupported | operations20261212 |
| CAP-065 | telegram | channel | incoming | message.location_live | false | PASS | показано как unsupported | operations20261212 |
| CAP-066 | whatsapp | direct | incoming | message.location_live | false | PASS | показано как unsupported | operations20261212 |
| CAP-066 | whatsapp | group | incoming | message.location_live | false | PASS | показано как unsupported | operations20261212 |
| CAP-067 | max | direct | incoming | message.location_live | unknown | PASS | показано как unsupported | operations20261212 |
| CAP-067 | max | group | incoming | message.location_live | unknown | PASS | показано как unsupported | operations20261212 |
| CAP-067 | max | channel | incoming | message.location_live | unknown | PASS | показано как unsupported | operations20261212 |
| CAP-068 | telegram | direct | outgoing | message.image | false | PASS | операция недоступна | continuation20261207 |
| CAP-068 | telegram | group | outgoing | message.image | false | PASS | операция недоступна | continuation20261207 |
| CAP-068 | telegram | channel | outgoing | message.image | false | PASS | операция недоступна | continuation20261207 |
| CAP-069 | telegram | direct | outgoing | message.video | false | PASS | операция недоступна | continuation20261207 |
| CAP-069 | telegram | group | outgoing | message.video | false | PASS | операция недоступна | continuation20261207 |
| CAP-069 | telegram | channel | outgoing | message.video | false | PASS | операция недоступна | continuation20261207 |
| CAP-070 | telegram | direct | outgoing | message.sticker | false | PASS | операция недоступна | continuation20261207 |
| CAP-070 | telegram | group | outgoing | message.sticker | false | PASS | операция недоступна | continuation20261207 |
| CAP-070 | telegram | channel | outgoing | message.sticker | false | PASS | операция недоступна | continuation20261207 |
| CAP-071 | telegram | direct | outgoing | message.poll | false | PASS | операция недоступна | continuation20261207 |
| CAP-071 | telegram | direct | outgoing | poll.vote | false | PASS | операция недоступна | continuation20261207 |
| CAP-071 | telegram | group | outgoing | message.poll | false | PASS | операция недоступна | continuation20261207 |
| CAP-071 | telegram | group | outgoing | poll.vote | false | PASS | операция недоступна | continuation20261207 |
| CAP-071 | telegram | channel | outgoing | message.poll | false | PASS | операция недоступна | continuation20261207 |
| CAP-071 | telegram | channel | outgoing | poll.vote | false | PASS | операция недоступна | continuation20261207 |
| CAP-072 | telegram | direct | outgoing | message.contacts | false | PASS | операция недоступна | continuation20261207 |
| CAP-072 | telegram | group | outgoing | message.contacts | false | PASS | операция недоступна | continuation20261207 |
| CAP-072 | telegram | channel | outgoing | message.contacts | false | PASS | операция недоступна | continuation20261207 |
| CAP-073 | telegram | direct | outgoing | message.location_static | false | PASS | операция недоступна | continuation20261207 |
| CAP-073 | telegram | direct | outgoing | message.location_live | false | PASS | операция недоступна | continuation20261207 |
| CAP-073 | telegram | group | outgoing | message.location_static | false | PASS | операция недоступна | continuation20261207 |
| CAP-073 | telegram | group | outgoing | message.location_live | false | PASS | операция недоступна | continuation20261207 |
| CAP-073 | telegram | channel | outgoing | message.location_static | false | PASS | операция недоступна | continuation20261207 |
| CAP-073 | telegram | channel | outgoing | message.location_live | false | PASS | операция недоступна | continuation20261207 |
| CAP-074 | whatsapp | direct | outgoing | message.image | false | PASS | операция недоступна | continuation20261207 |
| CAP-074 | whatsapp | group | outgoing | message.image | false | PASS | операция недоступна | continuation20261207 |
| CAP-074 | whatsapp | channel | outgoing | message.image | false | PASS | операция недоступна | continuation20261207 |
| CAP-075 | whatsapp | direct | outgoing | message.video | false | PASS | операция недоступна | continuation20261207 |
| CAP-075 | whatsapp | group | outgoing | message.video | false | PASS | операция недоступна | continuation20261207 |
| CAP-075 | whatsapp | channel | outgoing | message.video | false | PASS | операция недоступна | continuation20261207 |
| CAP-076 | whatsapp | direct | outgoing | message.sticker | false | PASS | операция недоступна | continuation20261207 |
| CAP-076 | whatsapp | group | outgoing | message.sticker | false | PASS | операция недоступна | continuation20261207 |
| CAP-076 | whatsapp | channel | outgoing | message.sticker | false | PASS | операция недоступна | continuation20261207 |
| CAP-077 | whatsapp | direct | outgoing | message.poll | false | PASS | операция недоступна | continuation20261207 |
| CAP-077 | whatsapp | direct | outgoing | poll.vote | false | PASS | операция недоступна | continuation20261207 |
| CAP-077 | whatsapp | group | outgoing | message.poll | false | PASS | операция недоступна | continuation20261207 |
| CAP-077 | whatsapp | group | outgoing | poll.vote | false | PASS | операция недоступна | continuation20261207 |
| CAP-077 | whatsapp | channel | outgoing | message.poll | false | PASS | операция недоступна | continuation20261207 |
| CAP-077 | whatsapp | channel | outgoing | poll.vote | false | PASS | операция недоступна | continuation20261207 |
| CAP-078 | whatsapp | direct | outgoing | message.contacts | false | PASS | операция недоступна | continuation20261207 |
| CAP-078 | whatsapp | group | outgoing | message.contacts | false | PASS | операция недоступна | continuation20261207 |
| CAP-078 | whatsapp | channel | outgoing | message.contacts | false | PASS | операция недоступна | continuation20261207 |
| CAP-079 | whatsapp | direct | outgoing | message.location_static | false | PASS | операция недоступна | continuation20261207 |
| CAP-079 | whatsapp | direct | outgoing | message.location_live | false | PASS | операция недоступна | continuation20261207 |
| CAP-079 | whatsapp | group | outgoing | message.location_static | false | PASS | операция недоступна | continuation20261207 |
| CAP-079 | whatsapp | group | outgoing | message.location_live | false | PASS | операция недоступна | continuation20261207 |
| CAP-079 | whatsapp | channel | outgoing | message.location_static | false | PASS | операция недоступна | continuation20261207 |
| CAP-079 | whatsapp | channel | outgoing | message.location_live | false | PASS | операция недоступна | continuation20261207 |
| CAP-080 | max | direct | outgoing | message.image | false | PASS | операция недоступна | continuation20261207 |
| CAP-080 | max | group | outgoing | message.image | false | PASS | операция недоступна | continuation20261207 |
| CAP-080 | max | channel | outgoing | message.image | false | PASS | операция недоступна | continuation20261207 |
| CAP-081 | max | direct | outgoing | message.video | false | PASS | операция недоступна | continuation20261207 |
| CAP-081 | max | group | outgoing | message.video | false | PASS | операция недоступна | continuation20261207 |
| CAP-081 | max | channel | outgoing | message.video | false | PASS | операция недоступна | continuation20261207 |
| CAP-082 | max | direct | outgoing | message.sticker | false | PASS | операция недоступна | continuation20261207 |
| CAP-082 | max | group | outgoing | message.sticker | false | PASS | операция недоступна | continuation20261207 |
| CAP-082 | max | channel | outgoing | message.sticker | false | PASS | операция недоступна | continuation20261207 |
| CAP-083 | max | direct | outgoing | message.poll | false | PASS | операция недоступна | continuation20261207 |
| CAP-083 | max | direct | outgoing | poll.vote | false | PASS | операция недоступна | continuation20261207 |
| CAP-083 | max | group | outgoing | message.poll | false | PASS | операция недоступна | continuation20261207 |
| CAP-083 | max | group | outgoing | poll.vote | false | PASS | операция недоступна | continuation20261207 |
| CAP-083 | max | channel | outgoing | message.poll | false | PASS | операция недоступна | continuation20261207 |
| CAP-083 | max | channel | outgoing | poll.vote | false | PASS | операция недоступна | continuation20261207 |
| CAP-084 | max | direct | outgoing | message.contacts | false | PASS | операция недоступна | continuation20261207 |
| CAP-084 | max | group | outgoing | message.contacts | false | PASS | операция недоступна | continuation20261207 |
| CAP-084 | max | channel | outgoing | message.contacts | false | PASS | операция недоступна | continuation20261207 |
| CAP-085 | max | direct | outgoing | message.location_static | false | PASS | операция недоступна | continuation20261207 |
| CAP-085 | max | direct | outgoing | message.location_live | false | PASS | операция недоступна | continuation20261207 |
| CAP-085 | max | group | outgoing | message.location_static | false | PASS | операция недоступна | continuation20261207 |
| CAP-085 | max | group | outgoing | message.location_live | false | PASS | операция недоступна | continuation20261207 |
| CAP-085 | max | channel | outgoing | message.location_static | false | PASS | операция недоступна | continuation20261207 |
| CAP-085 | max | channel | outgoing | message.location_live | false | PASS | операция недоступна | continuation20261207 |
| CAP-086 | telegram | direct | incoming | receipt.delivered | false | PASS | нет гарантии квитанции | continuation20261207 |
| CAP-087 | whatsapp | direct | incoming | receipt.delivered | true | PASS | подтверждена своя квитанция | continuation20261207 |
| CAP-088 | max | direct | incoming | receipt.delivered | false | PASS | нет гарантии квитанции | continuation20261207 |
| CAP-089 | telegram | direct | incoming | receipt.recipient_read | true | PASS | подтверждена своя квитанция | continuation20261207 |
| CAP-090 | whatsapp | direct | incoming | receipt.recipient_read | false | PASS | нет гарантии квитанции | continuation20261207 |
| CAP-091 | max | direct | incoming | receipt.recipient_read | false | PASS | нет гарантии квитанции | continuation20261207 |
| CAP-092 | telegram | group | incoming | receipt.delivered | unknown | PASS | статус не повышен | continuation20261207 |
| CAP-092 | telegram | group | incoming | receipt.recipient_read | unknown | PASS | статус не повышен | continuation20261207 |
| CAP-092 | telegram | channel | incoming | receipt.delivered | unknown | PASS | статус не повышен | continuation20261207 |
| CAP-092 | telegram | channel | incoming | receipt.recipient_read | unknown | PASS | статус не повышен | continuation20261207 |
| CAP-093 | whatsapp | group | incoming | receipt.delivered | unknown | PASS | статус не повышен | continuation20261207 |
| CAP-093 | whatsapp | group | incoming | receipt.recipient_read | unknown | PASS | статус не повышен | continuation20261207 |
| CAP-093 | whatsapp | channel | incoming | receipt.delivered | unknown | PASS | статус не повышен | continuation20261207 |
| CAP-093 | whatsapp | channel | incoming | receipt.recipient_read | unknown | PASS | статус не повышен | continuation20261207 |
| CAP-094 | max | group | incoming | receipt.delivered | false | PASS | нет гарантии квитанции | continuation20261207 |
| CAP-094 | max | group | incoming | receipt.recipient_read | false | PASS | нет гарантии квитанции | continuation20261207 |
| CAP-094 | max | channel | incoming | receipt.delivered | false | PASS | нет гарантии квитанции | continuation20261207 |
| CAP-094 | max | channel | incoming | receipt.recipient_read | false | PASS | нет гарантии квитанции | continuation20261207 |
| CAP-095 | telegram | нет оси | нет оси | history.bounded_recovery | true | PASS | частичная история | recheck20261212 |
| CAP-096 | whatsapp | нет оси | нет оси | history.bounded_recovery | true | PASS | частичная история | recheck20261212 |
| CAP-097 | max | нет оси | нет оси | history.bounded_recovery | true | PASS | частичная история | recheck20261212 |
| CAP-098 | telegram | direct | incoming | history.archive_import | false | PASS | нет полного импорта | continuation20261207 |
| CAP-098 | telegram | group | incoming | history.archive_import | false | PASS | нет полного импорта | continuation20261207 |
| CAP-098 | telegram | channel | incoming | history.archive_import | false | PASS | нет полного импорта | continuation20261207 |
| CAP-099 | whatsapp | direct | incoming | history.archive_import | false | PASS | нет полного импорта | continuation20261207 |
| CAP-099 | whatsapp | group | incoming | history.archive_import | false | PASS | нет полного импорта | continuation20261207 |
| CAP-099 | whatsapp | channel | incoming | history.archive_import | false | PASS | нет полного импорта | continuation20261207 |
| CAP-100 | max | direct | incoming | history.archive_import | false | PASS | нет полного импорта | continuation20261207 |
| CAP-100 | max | group | incoming | history.archive_import | false | PASS | нет полного импорта | continuation20261207 |
| CAP-100 | max | channel | incoming | history.archive_import | false | PASS | нет полного импорта | continuation20261207 |
| CAP-101 | telegram | direct | incoming | avatar.read | false | PASS | операция недоступна | recheck20261212 |
| CAP-102 | whatsapp | direct | incoming | avatar.read | true | PASS | чтение в личном диалоге | continuation20261207 |
| CAP-103 | max | direct | incoming | avatar.read | true | PASS | чтение в личном диалоге | continuation20261207 |
| CAP-104 | telegram | group | incoming | avatar.read | unknown | PASS | доступ не выдан | operations20261212 |
| CAP-104 | telegram | channel | incoming | avatar.read | unknown | PASS | доступ не выдан | operations20261212 |
| CAP-105 | whatsapp | group | incoming | avatar.read | unknown | PASS | доступ не выдан | operations20261212 |
| CAP-105 | whatsapp | channel | incoming | avatar.read | unknown | PASS | доступ не выдан | operations20261212 |
| CAP-106 | max | group | incoming | avatar.read | unknown | PASS | доступ не выдан | operations20261212 |
| CAP-106 | max | channel | incoming | avatar.read | unknown | PASS | доступ не выдан | operations20261212 |
| CAP-107 | telegram | group | нет оси | community.hierarchy | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-107 | telegram | channel | нет оси | community.hierarchy | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-108 | whatsapp | group | нет оси | community.hierarchy | true | PASS | открытие и возврат | repeat20261211 |
| CAP-108 | whatsapp | channel | нет оси | community.hierarchy | true | PASS | открытие и возврат | MB4-086 |
| CAP-109 | max | group | нет оси | community.hierarchy | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-109 | max | channel | нет оси | community.hierarchy | unknown | PASS | доступ не выдан | continuation20261207 |
| CAP-110 | telegram | нет оси | incoming | story.text | false | PASS | операция недоступна | recheck20261212 |
| CAP-111 | whatsapp | нет оси | incoming | story.text | true | PASS | отдельная история аккаунта | repeat20261211 |
| CAP-112 | max | нет оси | incoming | story.text | unknown | PASS | доступ не выдан | recheck20261212 |
| CAP-113 | telegram | нет оси | incoming | story.image | false | PASS | операция недоступна | operations20261212 |
| CAP-114 | whatsapp | нет оси | incoming | story.image | true | PASS | отдельная история аккаунта | repeat20261211 |
| CAP-115 | max | нет оси | incoming | story.image | unknown | PASS | доступ не выдан | operations20261212 |
| CAP-116 | telegram | нет оси | incoming | story.video | false | PASS | операция недоступна | operations20261212 |
| CAP-117 | whatsapp | нет оси | incoming | story.video | true | PASS | отдельная история аккаунта | repeat20261211 |
| CAP-118 | max | нет оси | incoming | story.video | unknown | PASS | доступ не выдан | operations20261212 |
| CAP-119 | telegram | нет оси | incoming | story.audio | false | PASS | операция недоступна | operations20261212 |
| CAP-120 | whatsapp | нет оси | incoming | story.audio | false | PASS | операция недоступна | operations20261212 |
| CAP-121 | max | нет оси | incoming | story.audio | unknown | PASS | доступ не выдан | operations20261212 |
| CAP-122 | telegram | нет оси | outgoing | story.publish | false | PASS | операция недоступна | operations20261212 |
| CAP-123 | whatsapp | нет оси | outgoing | story.publish | false | PASS | операция недоступна | continuation20261207 |
| CAP-124 | max | нет оси | outgoing | story.publish | unknown | PASS | доступ не выдан | operations20261212 |
| CAP-125 | telegram | direct | incoming | call.audio | true | PASS | аудио в личном чате | continuation20261207 |
| CAP-126 | whatsapp | direct | incoming | call.audio | true | PASS | аудио в личном чате | continuation20261207 |
| CAP-127 | max | direct | incoming | call.audio | true | PASS | аудио в личном чате | continuation20261207 |
| CAP-128 | telegram | group | incoming | call.audio | false | PASS | отказ до захвата | cap187Local20261212 |
| CAP-128 | telegram | channel | incoming | call.audio | false | PASS | отказ до захвата | cap187Local20261212 |
| CAP-129 | whatsapp | group | incoming | call.audio | false | PASS | отказ до захвата | cap187Local20261212 |
| CAP-129 | whatsapp | channel | incoming | call.audio | false | PASS | отказ до захвата | cap187Local20261212 |
| CAP-130 | max | group | incoming | call.audio | false | PASS | отказ до захвата | cap187Local20261212 |
| CAP-130 | max | channel | incoming | call.audio | false | PASS | отказ до захвата | cap187Local20261212 |
| CAP-131 | telegram | direct | incoming | call.video | false | PASS | отказ до сигнализации | operations20261212 |
| CAP-131 | telegram | group | incoming | call.video | false | PASS | отказ до сигнализации | MB4-064 |
| CAP-131 | telegram | channel | incoming | call.video | false | PASS | отказ до сигнализации | MB4-064 |
| CAP-132 | whatsapp | direct | incoming | call.video | false | PASS | отказ до сигнализации | operations20261212 |
| CAP-132 | whatsapp | group | incoming | call.video | false | PASS | отказ до сигнализации | operations20261212 |
| CAP-132 | whatsapp | channel | incoming | call.video | false | PASS | отказ до сигнализации | MB4-064 |
| CAP-133 | max | direct | incoming | call.video | false | PASS | отказ до сигнализации | operations20261212 |
| CAP-133 | max | group | incoming | call.video | false | PASS | отказ до сигнализации | MB4-064 |
| CAP-133 | max | channel | incoming | call.video | false | PASS | отказ до сигнализации | MB4-064 |
| CAP-134 | telegram | direct | outgoing | call.audio | true | PASS | аудио в личном чате | continuation20261207 |
| CAP-135 | whatsapp | direct | outgoing | call.audio | true | PASS | аудио в личном чате | continuation20261207 |
| CAP-136 | max | direct | outgoing | call.audio | true | PASS | аудио в личном чате | continuation20261207 |
| CAP-137 | telegram | group | outgoing | call.audio | false | PASS | отказ до захвата | cap187Local20261212 |
| CAP-137 | telegram | channel | outgoing | call.audio | false | PASS | отказ до захвата | cap187Local20261212 |
| CAP-138 | whatsapp | group | outgoing | call.audio | false | PASS | отказ до захвата | cap187Local20261212 |
| CAP-138 | whatsapp | channel | outgoing | call.audio | false | PASS | отказ до захвата | cap187Local20261212 |
| CAP-139 | max | group | outgoing | call.audio | false | PASS | отказ до захвата | cap187Local20261212 |
| CAP-139 | max | channel | outgoing | call.audio | false | PASS | отказ до захвата | cap187Local20261212 |
| CAP-140 | telegram | direct | outgoing | call.video | false | PASS | отказ до сигнализации | operations20261212 |
| CAP-140 | telegram | group | outgoing | call.video | false | PASS | отказ до сигнализации | MB4-064 |
| CAP-140 | telegram | channel | outgoing | call.video | false | PASS | отказ до сигнализации | MB4-064 |
| CAP-141 | whatsapp | direct | outgoing | call.video | false | PASS | отказ до сигнализации | MB4-064 |
| CAP-141 | whatsapp | group | outgoing | call.video | false | PASS | отказ до сигнализации | MB4-064 |
| CAP-141 | whatsapp | channel | outgoing | call.video | false | PASS | отказ до сигнализации | MB4-064 |
| CAP-142 | max | direct | outgoing | call.video | false | PASS | отказ до сигнализации | MB4-064 |
| CAP-142 | max | group | outgoing | call.video | false | PASS | отказ до сигнализации | MB4-064 |
| CAP-142 | max | channel | outgoing | call.video | false | PASS | отказ до сигнализации | MB4-064 |
| CAP-143 | telegram | direct | нет оси | call.service_history | true | PASS | события звонка в истории | continuation20261207 |
| CAP-144 | whatsapp | direct | нет оси | call.service_history | false | PASS | нет аналога журнала Telegram | continuation20261207 |
| CAP-145 | max | direct | нет оси | call.service_history | false | PASS | нет аналога журнала Telegram | continuation20261207 |
| CAP-146 | telegram | нет оси | нет оси | durability.send_ledger | true | PASS | повтор без нового эффекта | continuation20261207 |
| CAP-147 | whatsapp | нет оси | нет оси | durability.send_ledger | true | PASS | повтор без нового эффекта | continuation20261207 |
| CAP-148 | max | нет оси | нет оси | durability.send_ledger | true | PASS | повтор без нового эффекта | continuation20261207 |
| CAP-149 | telegram | нет оси | нет оси | durability.event_ack | true | PASS | запись до ACK | continuation20261207 |
| CAP-150 | whatsapp | нет оси | нет оси | durability.event_ack | true | PASS | запись до ACK | continuation20261207 |
| CAP-151 | max | нет оси | нет оси | durability.event_ack | true | PASS | запись до ACK | continuation20261207 |
| CAP-152 | telegram | нет оси | нет оси | runtime.network_native | true | PASS | проверен локальный запуск | MB4-102 |
| CAP-153 | whatsapp | нет оси | нет оси | runtime.network_native | true | PASS | проверен локальный запуск | operations20261212 |
| CAP-154 | max | нет оси | нет оси | runtime.network_native | true | PASS | проверен локальный запуск | MB4-102 |
| CAP-155 | telegram | нет оси | нет оси | maintenance.metadata_media_repair | true | PASS | восстановление в пределах доступа | operations20261212 |
| CAP-156 | whatsapp | direct | incoming | content.privacy_control | true | PASS | ограничение сохранено | operations20261212 |
| CAP-156 | whatsapp | group | incoming | content.privacy_control | true | PASS | ограничение сохранено | operations20261212 |
| CAP-157 | max | direct | incoming | content.privacy_control | true | PASS | ограничение сохранено | operations20261212 |
| CAP-157 | max | direct | incoming | media.durable_jobs | true | PASS | задание записано до ACK | repeat20261211 |
| CAP-157 | max | group | incoming | content.privacy_control | true | PASS | ограничение сохранено | operations20261212 |
| CAP-157 | max | group | incoming | media.durable_jobs | true | PASS | задание записано до ACK | operations20261212 |
| CAP-157 | max | channel | incoming | content.privacy_control | true | PASS | ограничение сохранено | operations20261212 |
| CAP-157 | max | channel | incoming | media.durable_jobs | true | PASS | задание записано до ACK | operations20261212 |
| CAP-158 | telegram | нет оси | нет оси | diagnostics.account | true | PASS | чтение администратором | repeat20261211 |
| CAP-159 | whatsapp | нет оси | нет оси | diagnostics.account | true | PASS | чтение администратором | repeat20261211 |
| CAP-160 | max | нет оси | нет оси | diagnostics.account | true | PASS | чтение администратором | repeat20261211 |
| CAP-161 | telegram | нет оси | нет оси | registry.account_binding | true | PASS | проверена привязка аккаунта | operations20261212 |
| CAP-162 | whatsapp | нет оси | нет оси | registry.account_binding | true | PASS | проверена привязка аккаунта | operations20261212 |
| CAP-163 | max | нет оси | нет оси | registry.account_binding | true | PASS | проверена привязка аккаунта | operations20261212 |
| CAP-164 | telegram | direct | нет оси | application.local_visible_read | true | — | прочитано видимое | cap187Local20261212 |
| CAP-164 | telegram | group | нет оси | application.local_visible_read | true | — | прочитано видимое | cap187Local20261212 |
| CAP-164 | telegram | channel | нет оси | application.local_visible_read | true | — | прочитано видимое | cap187Local20261212 |
| CAP-165 | whatsapp | direct | нет оси | application.local_visible_read | true | — | прочитано видимое | cap187Local20261212 |
| CAP-165 | whatsapp | group | нет оси | application.local_visible_read | true | — | прочитано видимое | cap187Local20261212 |
| CAP-165 | whatsapp | channel | нет оси | application.local_visible_read | true | — | прочитано видимое | cap187Local20261212 |
| CAP-166 | max | direct | нет оси | application.local_visible_read | true | — | прочитано видимое | cap187Local20261212 |
| CAP-166 | max | group | нет оси | application.local_visible_read | true | — | прочитано видимое | cap187Local20261212 |
| CAP-166 | max | channel | нет оси | application.local_visible_read | true | — | прочитано видимое | cap187Local20261212 |
| CAP-167 | telegram | direct | нет оси | application.call_list | true | — | чтение без управления | MB4-128 |
| CAP-168 | whatsapp | direct | нет оси | application.call_list | true | — | чтение без управления | MB4-128 |
| CAP-169 | max | direct | нет оси | application.call_list | true | — | чтение без управления | MB4-128 |
| CAP-170 | telegram | direct | нет оси | application.call_hints | true | — | подсказка без полномочий | operations20261212 |
| CAP-171 | whatsapp | direct | нет оси | application.call_hints | true | — | подсказка без полномочий | operations20261212 |
| CAP-172 | max | direct | нет оси | application.call_hints | true | — | подсказка без полномочий | operations20261212 |
| CAP-173 | telegram | direct | нет оси | application.call_acquire | true | — | захват без дозвона | recheck20261212 |
| CAP-174 | whatsapp | direct | нет оси | application.call_acquire | true | — | захват без дозвона | recheck20261212 |
| CAP-175 | max | direct | нет оси | application.call_acquire | true | — | захват без дозвона | recheck20261212 |
| CAP-176 | telegram | direct | outgoing | application.call_start | true | — | один запуск по ключу | repeat20261211 |
| CAP-177 | whatsapp | direct | outgoing | application.call_start | true | — | один запуск по ключу | repeat20261211 |
| CAP-178 | max | direct | outgoing | application.call_start | true | — | один запуск по ключу | repeat20261211 |
| CAP-179 | telegram | direct | incoming | application.call_answer | true | — | ответ владельца | recheck20261212 |
| CAP-179 | telegram | direct | incoming | application.call_reject | true | — | отклонение владельцем | operations20261212 |
| CAP-180 | whatsapp | direct | incoming | application.call_answer | true | — | ответ владельца | repeat20261211 |
| CAP-180 | whatsapp | direct | incoming | application.call_reject | true | — | отклонение владельцем | operations20261212 |
| CAP-181 | max | direct | incoming | application.call_answer | true | — | ответ владельца | repeat20261211 |
| CAP-181 | max | direct | incoming | application.call_reject | true | — | отклонение владельцем | operations20261212 |
| CAP-182 | telegram | direct | нет оси | application.call_hangup | true | — | завершение владельцем | recheck20261212 |
| CAP-182 | telegram | direct | нет оси | application.call_lease | true | — | продление своей аренды | recheck20261212 |
| CAP-183 | whatsapp | direct | нет оси | application.call_hangup | true | — | завершение владельцем | operations20261212 |
| CAP-183 | whatsapp | direct | нет оси | application.call_lease | true | — | продление своей аренды | operations20261212 |
| CAP-184 | max | direct | нет оси | application.call_hangup | true | — | завершение владельцем | operations20261212 |
| CAP-184 | max | direct | нет оси | application.call_lease | true | — | продление своей аренды | operations20261212 |
| CAP-185 | telegram | direct | нет оси | application.call_readiness_loss_cleanup | unknown | — | нет исключения MAX | operations20261212 |
| CAP-186 | whatsapp | direct | нет оси | application.call_readiness_loss_cleanup | unknown | — | нет исключения MAX | operations20261212 |
| CAP-187 | max | direct | нет оси | application.call_readiness_loss_cleanup | true | — | прежний владелец, только завершение | cap187Local20261212 |

</details>

<details>
<summary>История проверки до закрытия карточки. Статусы и команды относятся к датам прежних прогонов.</summary>

## Проверка поведения по операциям D08-r2 · 12 декабря 2026

**Карточка BLOCKED.** Синтетически подтверждено **329 из 365 ячеек поведения**. К ранее принятым 218 добавлено ещё 111. Из проверенных на этом этапе 147 ячеек открыто **36**. В матрице сохранены все 187 возможностей и 365 строк.

[Матрица и доказательства](capability-matrix-evidence.json) · [Открытые ячейки, владельцы и критерии](../../.cache/messagebox-v4/MB4-057/operations-20261212/MB4-057-remaining-cells.json) · [Квитанция и команды](../../.cache/messagebox-v4/MB4-057/operations-20261212/MB4-057-final.json) · [Сверенные входы](../../.cache/messagebox-v4/MB4-057/operations-20261212/verified-inputs.json)

В JSON актуальный срез указан в `latestAcceptance`. Для каждой строки заполнен раздел `operations20261212`. Для принятых ранее строк сохранена ссылка на предыдущий срез. Среди новых подтверждений 58 относятся к поддержке `true`, 27 к `false` и 26 к `unknown`. В последних двух категориях подтверждались отказ или фактический запасной способ отображения. Поддержка D08 не менялась.

Проверка матрицы включает 329 именованных проекций и 36 дополнительных проверок. Число пройденных проверок проекции и число подтверждённых ячеек поведения учитываются независимо. [Vitest](../../.cache/messagebox-v4/MB4-057/operations-20261212/matrix02/capability-matrix.json) · [Проверка PROG](../../.cache/messagebox-v4/MB4-057/operations-20261212/quality02/check.log) · [Проверка spec](../../.cache/messagebox-v4/MB4-057/operations-20261212/quality02/matrix-types.log)

| Ячейки | Что проверено |
| --- | --- |
| CAP-001–009, 161–163 | Собственные QR, истечение, чужой доступ, старые попытки, восстановление из сохранённого состояния и единственный эффект. У WhatsApp команда credentials изменила состояние с HTTP 201 без вызова провайдера. Нативный submit дал 422. [Авторизация](../../.cache/messagebox-v4/MB4-057/operations-20261212/auth01/observations.json) · [Регистрация WhatsApp](../../.cache/messagebox-v4/MB4-057/operations-20261212/wabind01/native.log) · [MAX](../../.cache/messagebox-v4/MB4-057/operations-20261212/mxauth01/auth.json) |
| CAP-016–019, 038–067 | В V4 передано 100 исходных событий и 28 дополнительных контрольных событий WhatsApp. Проверены запись до ACK, повтор, чтение своей истории и 404 чужому тенанту. Telegram сохраняет тип чата и эхо. Для входящих групп и каналов автор остался unknown. У исходных сообщений WhatsApp тип чата unknown. Контроль с добавленным типом учитывается отдельно. Для live location подтверждён только отказ нативного источника. [История](../../.cache/messagebox-v4/MB4-057/operations-20261212/ingress03/readback.json) · [Telegram](../../.cache/messagebox-v4/MB4-057/operations-20261212/tg02/observations.json) · [MAX](../../.cache/messagebox-v4/MB4-057/operations-20261212/max-comparison.json) |
| CAP-104–106, 113–124 | Защищённое чтение аватаров, отказ до выдачи байтов и обработка историй с разными результатами unsupported и unknown. Неверный вход story.audio даёт HTTP 503 без ACK. Статус политики проверен отдельно. [Политика Media](../../.cache/messagebox-v4/MB4-057/operations-20261212/rich03/rich.json) · [Аудио](../../.cache/messagebox-v4/MB4-057/operations-20261212/ingress03/story-audio.json) |
| CAP-108 · WhatsApp channel | Проверка joined_pair допускает @g.us и отклоняет @newsletter. Подтверждённого дочернего канала и scoped open/readback нет. [Проверка источника](../../.cache/messagebox-v4/MB4-057/operations-20261212/wab02/native.log) · [Результат группы](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-062-orca-20261207-3e9103b9f95f.json) |
| CAP-131–133, 140–142 | Все 18 запросов с video=true получили 400 до записи звонка и до обращения к провайдеру. Отдельно подтверждены пять отказов на нативной границе. Это входящие личные вызовы всех трёх провайдеров, входящий групповой WhatsApp и исходящий личный Telegram. [HTTP](../../.cache/messagebox-v4/MB4-057/operations-20261212/calls03/calls-observed.json) · [WhatsApp](../../.cache/messagebox-v4/MB4-057/operations-20261212/war01/native.log) · [Telegram](../../.cache/messagebox-v4/MB4-057/operations-20261212/tge02/outgoing-video.json) · [MAX](../../.cache/messagebox-v4/MB4-057/operations-20261212/max02/video.json) |
| CAP-152–157 | Проверены отказы при отсутствии ресурсов, восстановление WhatsApp и получение сообщений при отказе драйвера звонков. В Telegram проверены пределы 20 диалогов, 100 ссылок, 8 КиБ и 15 с. В MAX проверены отзыв, смена поколения, восемь попыток, приватный DNS и сохранение подписи. [Запуск](../../.cache/messagebox-v4/MB4-057/operations-20261212/runtime01/deny.log) · [Telegram](../../.cache/messagebox-v4/MB4-057/operations-20261212/tge02/bounds.json) · [WhatsApp](../../.cache/messagebox-v4/MB4-057/operations-20261212/wapriv01/native.log) · [MAX](../../.cache/messagebox-v4/MB4-057/operations-20261212/mxmedia02/media.json) |
| CAP-167–172 | Прежний запрос и запрос с include_directional_availability дали 409 для читателя без ответственности. Для include_call_views читатель до первой привязки получает 404, после захвата видит точный звонок без управления. Подтверждены подсказки для всех трёх провайдеров. В [повторе MB4-063](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-063-orca-20261212-c437199bda60.json) проверено чтение после захвата. Для первого входящего без привязки остаются открыты три ячейки по CALL-LIST и E26. Проверены can_claim и mine до и после захвата, другая вкладка, чужой тенант, устаревшая ревизия и попытки управления. [Первый снимок](../../.cache/messagebox-v4/MB4-057/operations-20261212/list03/directed-call-cases.json) · [Новый снимок](../../.cache/messagebox-v4/MB4-057/operations-20261212/views02/views.json) |
| CAP-179–187 | Проверены точный владелец, другая вкладка, просроченная ревизия, Reject, Hangup, продление lease и потеря готовности. После переподключения владелец снова смог завершить свой вызов в Telegram и WhatsApp. [Текущий прогон](../../.cache/messagebox-v4/MB4-057/operations-20261212/calls03/calls-observed.json) · [Прежнее подтверждение CAP-187](../../.cache/messagebox-v4/MB4-057/cap187-local-20261212/max01/cap187-observations.json) |

### Что осталось проверить

| Причина | Строк | Основные владельцы |
| --- | --- | --- |
| Нет точного отказа нативного видеовызова для этой комбинации | 13 | MB4-064 |
| Нужна полная проверка сетевого профиля и ABI | 2 | MB4-055 |
| До первого захвата читатель с правом доступа получил 404 | 3 | MB4-063 |
| Нет подтверждённого дочернего канала WhatsApp | 1 | MB4-062 |
| Не определён автор в группе или канале Telegram | 2 | MB4-050 |
| Нет входящего события WhatsApp channel | 1 | MB4-048 |
| Изменение состояния WhatsApp при запросе credentials | 1 | MB4-046 |
| История WhatsApp возвращает неизвестный тип исходного чата | 13 | MB4-049 |

Владельцы всех проверок перечислены по строкам. Для MB4-066 и MB4-098 подготовлены точные идентификаторы открытых случаев и проверяемые критерии. Реальные учётные записи, доставка и звонки остаются у владельца в MB4-103 и MB4-100.

## Предыдущие срезы

Числа и статусы ниже относятся к датам соответствующих прогонов.

## Приёмка CAP-187 и оставшихся локальных сценариев · 12 декабря 2026

**Карточка BLOCKED.** Синтетически подтверждено **218 из 365 ячеек поведения** (+22 к 196). Открыто **147**. Прошли **365 из 365** проверок матрицы D08-r2, включая 329 именованных проекций и 36 дополнительных проверок. [Открытые ячейки с владельцами](../../.cache/messagebox-v4/MB4-057/cap187-local-20261212/MB4-057-remaining-cells.json) · [Квитанция](../../.cache/messagebox-v4/MB4-057/cap187-local-20261212/MB4-057-final.json)

| Ячейки | Наблюдение |
| --- | --- |
| CAP-187 · MAX direct | Штатный `POST /api/v1/calls/control/query` сохранил прежний handle точного владельца после отказа коннектора и после `native_connected=false`. В ответе 200 сохранились `unknown` и область прежнего вызова. Другому оператору, новой вкладке, просроченному scope и новым Dial/Answer отказано. Повтор дал прежнее состояние или отказ. У коннектора зафиксированы ровно исходные `claim`, `reject`. [MB4-063](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-063-orca-20261212-15539a8c1c2b.json) · [Повтор HTTP и PostgreSQL](../../.cache/messagebox-v4/MB4-057/cap187-local-20261212/max01/cap187-observations.json) · [Контроль scope](../../.cache/messagebox-v4/MB4-057/cap187-local-20261212/max01/cap187-fences.json) |
| CAP-128–130, CAP-137–139 · аудио в группах и каналах | Двенадцать точных комбинаций provider × group/channel × incoming/outgoing получили 404 `RESOURCE_UNAVAILABLE`. Учётная запись была подключена, рабочая сессия принадлежала оператору. Прочитан список коннектора, действий провайдера и записей звонка ноль. [Двенадцать наблюдений](../../.cache/messagebox-v4/MB4-057/cap187-local-20261212/calls01/directed-call-cases.json) |
| CAP-164–166 · локальное чтение | Chromium 156 подтвердил 9 из 9 точных комбинаций. В принятых случаях открытое окно переноса и потеря фокуса оставили ноль запросов. При пороге 200 мс Chromium зафиксировал первый запрос через 202.8–305.4 мс после возврата фокуса. PostgreSQL сохранила 105 видимых входящих ID текущей сессии через пачки по 100 и 5. Отсечены сообщение вне области просмотра, исходящее сообщение и входящее без этой сессии. [Наблюдения Chromium](../../.cache/messagebox-v4/MB4-057/cap187-local-20261212/browser-inputs/reads07/browser/cases.json) |
| CAP-167–169 · список звонков | Трое операторов с read ACL без собственной ответственности и с selected-empty получили 409 `OWNERSHIP_CHANGED`. Каждый владелец видит свой звонок, чужой тенант получил 403. Открыто до появления разрешённого read-only списка. [HTTP-наблюдения](../../.cache/messagebox-v4/MB4-057/cap187-local-20261212/calls01/directed-call-cases.json) |
| CAP-170–172 · подсказки | Штатный ответ владельца не содержит `can_claim` и `mine`. При смене экземпляра клиента исходный handle скрыт, устаревший Answer получил 409, действий провайдера ноль. Открыто до появления штатных подсказок. [HTTP-наблюдения](../../.cache/messagebox-v4/MB4-057/cap187-local-20261212/calls01/directed-call-cases.json) |
| CAP-131–133, CAP-140–142 · видео | 18 ячеек открыты. Для входящих требуется точный нативный video offer и результат его отказа на профильном адаптере. Исходящему продукту требуется различимый сценарий video intent с отказом до эффекта. `prepare` в действующем контракте передаёт направление аудиозвонка. [Источники контракта и недостающие входы](../../.cache/messagebox-v4/MB4-057/cap187-local-20261212/call-video-inputs.json) |
| CAP-108 · WhatsApp channel | Требуется подтверждённый child `kind=channel` и scoped open/readback. Сценарий с child `kind=group` сохранён на своей строке. Владельцы MB4-062 и MB4-086. [Закреплённый вход](../../.cache/messagebox-v4/MB4-057/recheck-20261212/verified-inputs.json) |

Прошли `make check`, отдельная проверка spec и целевой Vitest. [Make](../../.cache/messagebox-v4/MB4-057/cap187-local-20261212/quality01/check.log) · [Spec lint/types](../../.cache/messagebox-v4/MB4-057/cap187-local-20261212/quality01/matrix-types.log) · [Vitest](../../.cache/messagebox-v4/MB4-057/cap187-local-20261212/matrix01/capability-matrix.json)

Боевые проверки остаются у владельца в MB4-103 и MB4-100. [Матрица JSON](capability-matrix-evidence.json) · [Точные входы](../../.cache/messagebox-v4/MB4-057/cap187-local-20261212/verified-inputs.json)

## Приёмка · 12 декабря 2026

**Карточка BLOCKED.** Синтетическое поведение подтверждено для **196 из 365 ячеек**. Прибавилось 12 к 184. Открыты **169 ячеек**, из них 60 для Telegram, 46 для WhatsApp и 63 для MAX. Для каждой открытой ячейки указаны провайдер, тип чата, направление, операция, требуемый вход и владелец. [Матрица JSON](capability-matrix-evidence.json) · [Открытые ячейки](../../.cache/messagebox-v4/MB4-057/recheck-20261212/MB4-057-remaining-cells.json)

| Слой | Результат |
| --- | --- |
| D08-r2 и проекция | **PASS.** Канонические 187 CAP и 365 ячеек сохранены. Прошли 329 именованных wire-проекций и 36 проверок направлений, legacy, области поддержки, health и outage. [Vitest](../../.cache/messagebox-v4/MB4-057/recheck-20261212/current/capability-matrix.json) |
| Проверка checkout | **PASS.** `make check`, форматирование проверяемого файла, ESLint и test TypeScript завершились с кодом 0. [Make](../../.cache/messagebox-v4/MB4-057/recheck-20261212/quality/check.log) · [Проверка spec](../../.cache/messagebox-v4/MB4-057/recheck-20261212/quality/matrix-types.log) |
| Целевые проверки поведения | 28 именованных случаев прошли. Прежний HTTP-профиль отметки чтения остановился при проверке закреплённого входа MB4-038 для схемы 045_003. Отдельный текущий HTTP-сценарий отзыва прошёл на 052_003. [Инвентарь 176 проверенных ячеек](../../.cache/messagebox-v4/MB4-057/recheck-20261212/fixture-inventory.json) · [Точные имена и результаты](../../.cache/messagebox-v4/MB4-057/recheck-20261212/delta.json) |
| Боевые проверки | **NOT_RUN_OWNER.** Реальные аккаунты, provider delivery/read, live duplex и cutover остаются у владельца. [Поимённые проверки](../../.cache/messagebox-v4/MB4-057/recheck-20261212/MB4-057-remaining-cells.json) |

### Новые синтетические подтверждения

| Ячейки | Наблюдение |
| --- | --- |
| CAP-095 · Telegram | Из 103 диалогов с 104 сообщениями выбраны 100×100, `offset_id=0`. Повтор исходного ключа после перезапуска дал ноль SDK вызовов. Штатный ingest сохранил два сообщения на cutoff и после, подтвердил partial и ACK после commit. [MB4-050](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-050-orca-20261212-ab65354c81ae.json) |
| CAP-096 · WhatsApp | Закреплённый SDK принял HistorySync. Refresh и перезапуск не запустили новый запрос истории. Штатный контроллер сохранил три сообщения после применения cutoff, вернул partial и догнал нативный ACK до 9 после commit. [MB4-049](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-049-stock-acceptance-20261211-d66376f3565a.json) · [MB4-102](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-102-orca-20261211-8b1db9ea0553.json) |
| CAP-097 · MAX | Из 104 чатов выбраны 100, `backward=100, forward=0`. Проверены −1/0/+1 мс вокруг immutable cutoff, восстановление после пропуска и повтор без I/O. Штатный контроллер подтвердил два сообщения, partial и ACK после commit. [MB4-051](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-051-orca-20261212-d8acf66271b1.json) |
| CAP-101, CAP-110, CAP-112 | Owning Media отказал Telegram direct avatar. Входящая текстовая story дала `unsupported` для Telegram и `unknown` для MAX. Запросов в хранилище списка не было. [Avatar](../../.cache/messagebox-v4/MB4-057/recheck-20261212/behavior02/avatar-provider-gates.json) · [Stories](../../.cache/messagebox-v4/MB4-057/recheck-20261212/behavior02/story-provider-gates.json) |
| CAP-173–175, CAP-179 Answer | Штатный Prepare/claim для direct Telegram, WhatsApp и MAX привязал вызов к владельцу и аккаунту. Повтор Prepare сохранил ID. Входящий Telegram Answer дал один контролируемый нативный эффект и состояние active в PostgreSQL. [MB4-115](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-115-orca-20261205-6a6c771d4068.json) · [MB4-065](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-065-orca-20261205-d3a7561833af.json) · [Текущий HTTP/DB](../../.cache/messagebox-v4/MB4-057/recheck-20261212/behavior01/call-control-races.json) |
| CAP-182 Hangup и lease | В Telegram direct Chromium R1 подтвердил обе аренды, один Hangup и остановку WSS и аудио через штатный шлюз. Доступность направленных действий в общем кабинете остаётся отдельным критерием MB4-077. [MB4-077](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-077-orca-20261212-716e7490ba17.json) |

Сверены 17 квитанций и хеши использованных исходных артефактов. Для трёх окон четыре исходных файла штатной принимающей границы совпали с текущим checkout. [Сверка хешей, команды и наблюдения](../../.cache/messagebox-v4/MB4-057/recheck-20261212/verified-inputs.json)

### Открытые критерии

- **CAP-108 · WhatsApp channel, MB4-062 и MB4-086.** Закреплённый S09 проверяет GroupServer JID и публикует связи из `GetSubGroups` с child `kind=group`. Штатный scoped open и readback подтвердили группу. Требуется отдельный provider-confirmed child `kind=channel` с проверкой его scoped open/readback. [Вход S09 и scoped доказательства](../../.cache/messagebox-v4/MB4-057/recheck-20261212/verified-inputs.json)
- **CAP-187 · MAX direct, MB4-064/065/102.** При отказе readiness коннектора точный владелец видел существующий вызов в `unknown`. После `native_connected=false` штатный `POST /api/v1/calls/control/query` вернул тому же владельцу **404 `RESOURCE_UNAVAILABLE`** при действующем доступе к диалогу. Второму оператору отказано, новые Dial/Answer закрыты. Повтор исходного ключа не добавил эффекта. Нужен сохраняемый cleanup handle точного владельца. [Наблюдения HTTP и PostgreSQL](../../.cache/messagebox-v4/MB4-057/recheck-20261212/max01/cap187-observations.json)
- **Остальные 167 ячеек.** Для каждой зафиксированы точный сценарий и владелец. Например, MB4-073 подтвердил Telegram direct видимый входящий ID в Chromium, текущий HTTP подтвердил отказ после logout. Для этой ячейки остались браузерные измерения background/blur, модального окна, debounce и пачки. [Поимённый список для MB4-066 и MB4-098](../../.cache/messagebox-v4/MB4-057/recheck-20261212/MB4-057-remaining-cells.json)

## Повторная локальная приёмка · 11 декабря 2026

**Статус — BLOCKED.** Синтетически подтверждены 184 из 365 ячеек в границах указанных проверок. Добавилось 23 подтверждений к 161 от предыдущей приёмки. Для каждой из 181 открытых ячеек сохранены провайдер, тип чата, направление, необходимое доказательство и владелец. [Матрица JSON](capability-matrix-evidence.json) · [Открытые ячейки](../../.cache/messagebox-v4/MB4-057/recheck-20261211/MB4-057-remaining-cells.json) · [Квитанция](../../.cache/messagebox-v4/MB4-057/recheck-20261211/MB4-057-final.json)

### UI-035 · Account diagnostics и состояние истории

Все шесть критериев UI-035 по **CAP-095–097 и CAP-158–160** прошли на Telegram, WhatsApp и MAX. Штатный `GET /api/v1/provider-accounts/{accountId}/health?include=history` вернул `no-store`, `current/partial` с точным временем при подтверждённом событии, а также `unknown` и `stale` с пустыми state и observedAt. После позднего события, повтора и перепривязки читается только допустимая проекция. GET без параметра соответствует прежней схеме. Все 108 записей журнала миграций PostgreSQL 18.6 побайтово сверены по ID, хешу и времени с MB4-052. [HTTP и PostgreSQL](../../.cache/messagebox-v4/MB4-057/recheck-20261211/a03/history-http.json) · [Схема 052_003](../../.cache/messagebox-v4/MB4-057/recheck-20261211/a03/migration-ledger.log) · [MB4-052](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-052-orca-20261211-3d8ed6dc0f88.json)

Chromium 156 выполнил восемь сценариев штатного маршрута Accounts. Подтверждены обновление, видимая отметка partial, stale, переключение аккаунта, отзыв роли и сессии, сетевая ошибка с повтором и пагинация. Собранные web-файлы совпали со сборкой MB4-078. Защищённый журнал подтвердил level, operation, direction, outcome, code и HTTP на страницах 50 и 1. Чужой аккаунт получил 404, просроченный курсор — 409 `CURSOR_EXPIRED`. [Наблюдения Chromium](../../.cache/messagebox-v4/MB4-057/recheck-20261211/a03/browser/cases.json) · [Журнал](../../.cache/messagebox-v4/MB4-057/recheck-20261211/a03/history-journal.log) · [MB4-078](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-078-orca-20261211-1a662dbf1e3e.json)

### Проверки и сопоставление с профильными результатами

| Набор | Синтетический результат |
| --- | --- |
| Основная матрица | 365/365, включая 329 wire-проекций и по одной новой проверке opt-in health для каждого провайдера. [Vitest](../../.cache/messagebox-v4/MB4-057/recheck-20261211/a03/capability-matrix.json) |
| UI-035 HTTP и операции | 6/6 по истории, 15/15 по health и журналу, 1/1 по курсору журнала. Фильтры истории и курсора оставили за рамками отбора 1 и 3 случая соответственно. [Vitest](../../.cache/messagebox-v4/MB4-057/recheck-20261211/a03/connector-operations.json) |
| QA-029 outage и UI-007 Resolve | 11/11 по commit, ACK, replay и cutoff, 26/26 по штатному Resolve. [Faults](../../.cache/messagebox-v4/MB4-057/recheck-20261211/a03/provider-faults.json) · [Resolve](../../.cache/messagebox-v4/MB4-057/recheck-20261211/a03/conversation-resolve-http.json) |
| Calls | 13/13 в HTTP/DB-фикстуре с синтетическими портами. [Vitest](../../.cache/messagebox-v4/MB4-057/recheck-20261211/c02/call-control-races.json) Квитанция MB4-119 подтверждает по одному Start в Telegram, WhatsApp и MAX и по одному Answer в WhatsApp и MAX в штатном HTTP/WSS со своим стендом. [MB4-119](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-119-orca-20261207-98759485ce34.json) |

MB4-061 подтверждает direct inbound для конкретных типов Telegram, WhatsApp и MAX через типизированный синтетический источник, штатный HTTP и PostgreSQL. Отдельно проверены четыре MAX descriptor/job-ID перед ACK, сохранение caption и идемпотентный replay. Подтверждение WhatsApp stories учитывает MB4-076/061. Связка WhatsApp group использует MB4-076/119/062. MB4-075 и MB4-060 подтверждают исходящий WhatsApp Voice в scoped-диалоге, включая один эффект по исходному ключу. Для каждой затронутой строки указана фактически проверенная граница. [Сверка входов и оригинальных артефактов](../../.cache/messagebox-v4/MB4-057/recheck-20261211/verified-inputs.json) · [Результаты по ячейкам](../../.cache/messagebox-v4/MB4-057/recheck-20261211/delta.json)

### Открытые локальные критерии

| Критерий | Требуемый вход и владелец |
| --- | --- |
| CAP-095–097 · 3 ячейки истории провайдера | В Telegram нужен профиль полного окна 100×100, в WhatsApp — сквозной SDK HistorySync с неизменным cutoff и счётчиком новых fetch, в MAX — окно 100×100 после first_connected_at и повтор входа. Владельцы MB4-048/049/050/051/102/120 по ячейкам. |
| CAP-108 · WhatsApp channel | Требуется подтверждённый child с kind=channel и сквозной scoped open/readback. Стенды, где создан kind=group, подтверждают строку group. Владельцы MB4-062 и MB4-086. |
| CAP-187 · MAX cleanup | Требуется сценарий потери readiness с сохранением узкого cleanup handle у точного прежнего владельца и отказом другому оператору, новому dial/answer и повтору unknown. Владельцы MB4-064/065/102. |
| Остальные 176 ячеек | Нужны поимённые проверки операций, контекста и полномочий из списка открытых ячеек. |

Реальные аккаунты и подключения, provider delivery/read, live duplex и cutover остаются у владельца в MB4-103 и MB4-100. [Поимённые границы](../../.cache/messagebox-v4/MB4-057/recheck-20261211/MB4-057-remaining-cells.json)

## История повторной приёмки · 7 декабря 2026

**Статус — BLOCKED.** В 161 из 365 ячеек синтетический критерий подтверждён в указанном слое. Для 204 ячеек указаны конкретный ключ, оставшийся сценарий и владелец. Поимённый список включает и те ячейки, где проекция capability уже прошла, а проверка действия или полномочий ещё требуется. [Матрица JSON](capability-matrix-evidence.json) · [Открытые ячейки](../../.cache/messagebox-v4/MB4-057/MB4-057-remaining-cells.json) · [Новая квитанция](../../.cache/messagebox-v4/MB4-057/MB4-057-continuation-final.json)

### UI-035 · история, refresh и журнал

Через входной HTTP каждого провайдера приняты текущее и запоздалое события `history` со `state=partial`. Для каждого аккаунта в PostgreSQL сохранены оба события и получены два ACK. Штатные GET аккаунта, `/capabilities`, `/health` и `/logs` вернули 200 до событий, между ними и после refresh. `history.bounded_recovery` осталось фактом поддержки и доступности наблюдения. Аккаунтный DTO и capability DTO не передают сохранённый результат импорта и его свежесть. Код кабинета рендерит поддержку и готовность из этих DTO. Для сквозного критерия UI-035 нужен опубликованный account-bound readback partial/stale и отображение после refresh. Открыты **CAP-095–097 и CAP-158–160**, владельцы MB4-052 и MB4-078. [Точные HTTP-наблюдения](../../.cache/messagebox-v4/MB4-057/continuation-20261207/ui035-http-observations.json)

На штатном `/logs` строки `message_history` сохранили level, operation, direction, outcome, code и HTTP. Размеры страниц — **50 и 1**, без повтора ID. Чужой аккаунт получил 404, курсор после смены ревизии — **409 `CURSOR_EXPIRED`**, новый refresh — 200. Прошли 4/4 HTTP-сценария UI-035, 15/15 проверок Connector Operations и 10/10 компонентных проверок Accounts UI. Браузерное доказательство MB4-078 относится к его сохранённому стенду. [HTTP-прогон](../../.cache/messagebox-v4/MB4-057/continuation-20261207/logs/diagnostics-ui035-history.log) · [MB4-078](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-078-orca-20261205-63dcfd915847.json)

### Синтетически проверенные ячейки и открытые края

- Повторены 11/11 сценариев входного контура MB4-056. Для CAP-098–100 подтверждены cutoff и отсутствие заявления полного импорта. Для CAP-146–151 сопоставлены именованные proof ACK, replay и исходного ключа из MB4-056. Политика прямых native receipt для CAP-086–091 подтверждена для трёх провайдеров, отдельно от accepted. Непрямые CAP-092–094 сохраняют собственный unknown/unsupported. [Повтор MB4-056](../../.cache/messagebox-v4/MB4-057/continuation-20261207/logs/history-provider-faults.log)
- Для CAP-020–022 и CAP-026–031 сверены профильные квитанции адаптеров и текущие границы Send/Voice. Лимит 600 секунд проходит, 600,001 отклоняется в проверке адаптера Voice. Для CAP-068–085 пройдены 72 поимённых отказа публичной схемы Send и один контрольный случай. Это доказательство схемы команды, включая допуск одного вложения. [Границы Send](../../.cache/messagebox-v4/MB4-057/continuation-20261207/logs/boundary-provider-outbound-support.log) · [Отказы rich send](../../.cache/messagebox-v4/MB4-057/continuation-20261207/logs/unsupported-send.log)
- CAP-143–145 подтверждены повтором девяти сценариев собранного API на синтетической PostgreSQL. Telegram публикует journal после commit; WA и MAX не получают эквивалентной истории. Для CAP-125–127 и CAP-134–136 проверенные квитанции MB4-065 и MB4-115 фиксируют синтетическое управление и PCM. **CAP-187** ждёт один точный сценарий очистки MAX для прежнего владельца после потери readiness. [Повтор журнала звонков](../../.cache/messagebox-v4/MB4-057/continuation-20261207/logs/direct-call-history.log)
- **CAP-108 group** и **CAP-111/114/117** подтверждены приложенным прогоном MB4-076. Сверены 904 собранных JavaScript-файла API с локальной сборкой, 42 HTTPS-наблюдения и пять сценариев Chromium на сохранённой сборке. Подтверждены scoped tree для group, список stories с пагинацией и partial, проверка отзыва, отображение text/image/video. **CAP-108 channel** остаётся открытой для точного channel fixture. [MB4-114](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-114-orca-20261205-d44cd223edd4.json) · [MB4-076](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-076-orca-20261207-e952e3fd49e9.json)

Все оставшиеся локальные условия перечислены в JSON с полными идентификаторами. Реальные аккаунты и подключения, доставку и read, дуплекс с реальным участником, production и cutover принимает владелец отдельно через MB4-103 и MB4-100.

### Проверка PROG

Три отдельных снимка прошли сверку SHA-256. В первом `make check` выявил неиспользованный `AccessScope` в Community UI. Второй зафиксировал две ошибки типа в `scoped-community-tree-ownership.ts`. На третьем typecheck прошёл, ESLint остановился на `max-lines` в `private-rich-content.ts:318`. Следующая попытка зафиксировать актуальное дерево выявила параллельное изменение четырёх файлов Media во время копирования. Этот снимок исключён из результатов. На последнем стабильном снимке прошли сборка API и полный `make check`; его скомпилированный API совпал со стендом MB4-076. [Последний проверенный снимок](../../.cache/messagebox-v4/MB4-057/continuation-applied-check-20261207/logs/make-check.log) · [Побайтовая сверка MB4-076](../../.cache/messagebox-v4/MB4-057/continuation-applied-check-20261207/mb4076-byte-comparison.json) · [Проверка дрейфа](../../.cache/messagebox-v4/MB4-057/continuation-published-check-20261207/source-after.sha256)


## Приёмка до повторного прогона

**Статус карточки — BLOCKED.** Сверены 187 обязательств D08-r2 и 365 ячеек WhatsApp, Telegram и MAX. На последнем зафиксированном снимке прошли все 362 проверки основного набора. Они покрывают 329 поимённых проекций provider wire, 24 комбинации направлений и raw-состояний, три проверки legacy fallback, три ограничения исходной поддержки и три HTTP-сценария outage/recovery. 36 ячеек полномочий приложения требуют доказательств на собственных маршрутах. [Матрица JSON](capability-matrix-evidence.json) · [D08-r2](../../memory/plans/0067-messagebox-v4/decision-records/provider-support.md#d08-r2--final-delegated-technical-acceptance) · [Итоговая квитанция](../../.cache/messagebox-v4/MB4-057/MB4-057-final.json)

## Как читать ячейку

Ключ включает CAP ID, provider, chat kind, направление и операцию. Контекст community состоит из подтверждённой связки родителя и дочерней беседы с собственной проверкой доступа. Для account-level фактов и полномочий приложения используется применимость, заданная D08. Исходная поддержка V3 сохраняется с указателем на источник и ревизией `c5148946340d06c9549ea3a539daab723c88fad5`. Обратное направление и другой тип чата требуют отдельного доказательства.

- `v3` хранит источник, историческую поддержку и профиль. `v4.observed` задаёт закреплённый синтетический wire и ожидаемые raw/effective значения для повторяемого теста.
- `review20261207.projection` хранит исход текущей проверки и полное имя. `behavior` указывает проверенную границу и точное имя сценария. `upstream` ссылается на доказательство профильной карточки в её собственном окружении. `unresolved` и `gateOwners` указывают, что требуется для полного подтверждения.
- Предыдущие результаты сохранены с исходными статусами. Раздел `review20261207` содержит текущие команды, результаты, хеши и сопоставление со свежими входами. Все боевые проверки остаются `NOT_RUN_OWNER`.

## Выполненные сценарии

| Критерий | Результат и граница |
| --- | --- |
| QA-029 · направления и tri-state | Для direct text каждого провайдера проверены входящее и исходящее направление с raw true, false, null и отсутствующим полем. Обратный флаг меняется независимо. Проверенные legacy-профили Telegram и WhatsApp сохраняют только direct outgoing document fallback. MAX и непроверенный профиль оставляют поддержку неизвестной. Отдельно проверены Telegram direct photo, WA group text и MAX outgoing image. |
| QA-029 · outage, authority и recovery | Три HTTP-кейса проверили по два аккаунта одного провайдера в разных синтетических тенантах и соседний провайдер. HTTP 503 оставил support неизвестной при сохранённом historical support. Чужой аккаунт получил 404, readiness API оставалась 200, восстановление вернуло исходное true. Каждый кейс сделал четыре provider GET. Дополнительные проверки подтвердили роль, одноразовый допуск и запрет публикации после смены сессии, поколения или конфигурации. |
| UI-007 · New Talk | Телефон проходит через нужный аккаунт WA, TG и MAX, username доступен Telegram. WA/MAX отклоняют username до provider lookup. Resolve не создаёт рабочую сессию и не отправляет сообщение. Первый HTTP Send отклоняется до явно подтверждённого Start и ставится в очередь после него. Отдельно подтверждён отказ при чужой рабочей сессии. [MB4-054](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-054-orca-20261207-782cb068c07f.json) · [MB4-071](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-071-orca-20261207-b25fc7823600.json) |
| UI-035 · Account diagnostics | Пройдены штатные GET с правами администратора, отказы для чужих аккаунтов и ролей, обновление после сбоя, безопасный журнал и изоляция одинаковых идентификаторов. MB4-078 подтверждает собственную синтетическую браузерную проверку. Для текущего снимка ещё нужен сквозной readback неполной и устаревшей истории после refresh. [MB4-078](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-078-orca-20261205-63dcfd915847.json) |
| Faults, история, квитанции | Для MB4-056 сверены хеши артефактов и результаты четырёх заявленных профилей. Квитанция подтверждает ACK после commit, точный cutoff, durable replay, запрет повтора unknown и монотонный direct read Telegram. Проверки полного окна TG и MAX, WA HistorySync, частичного readback и неизменного `first_connected_at` через restart/re-auth остаются привязанными к профильным доказательствам. [MB4-056](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-056-orca-20261207-a58509d8c0c8.json) |
| Media, community и Calls | Сценарии community facade различают unknown, пустое дерево, отказ, потерю доступа и запоздалый результат. Фикстуры stories покрывают text/image/video metadata и отдельную видимость. Входящие и исходящие аудиозвонки имеют отдельные строки по каждому провайдеру. MB4-115 доказывает синтетические Prepare, ticket и PCM на штатном gateway и lease/revoke. Durable journal Telegram сверяется с MB4-065. [MB4-113](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-113-orca-20261207-c1f33e687fb2.json) · [MB4-114](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-114-orca-20261205-d44cd223edd4.json) · [MB4-115](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-115-orca-20261205-6a6c771d4068.json) · [MB4-065](../../memory/plans/0067-messagebox-v4/execution-run/results/MB4-065-orca-20261205-d3a7561833af.json) |

## Что требуется для полной приёмки

| Критерий | Незакрытая проверка | Владелец |
| --- | --- | --- |
| UI-035 и partial history | Сквозная проверка текущего UI с журналом level/operation/direction/outcome/code/HTTP, refresh/pagination, ACL и видимым partial/stale. Профиль History HTTP отклонил допуск схемы `120_001`. Для отдельных TG/WA/MAX нужны совместимые fixtures и привязка окна к сохранённому cutoff/first connection. | MB4-048, MB4-052, MB4-078 |
| Provider regression | Собрать по точным аккаунту, типу чата и направлению оставшиеся behavioral fixtures, включая лимиты WA/MAX, delivery/read/replay и два аккаунта при смене полномочий. Для MAX отдельная проверка исключения readiness-loss и неизвестного исхода вызова. | MB4-049, MB4-051, MB4-056, MB4-065, MB4-066 |
| Advanced | Связать точные evidence для rich media/story/child и bound control с оставшимися ячейками. Отдельные проверки полного кабинета и scoped dialog выполняются на совместимом неизменяемом снимке. | MB4-066, MB4-076, MB4-098 |
| Боевой этап | Живые провайдеры, реальные аккаунты, доставленные сообщения, read receipts и дуплексное аудио с реальным участником. Production и cutover проходят отдельными воротами. | Владелец, MB4-103 и MB4-100 |

MB4-066 получает ячейки Media, community и Calls, границы проекций и поимённые проверки. MB4-098 получает трассировку D08/V3, хеши снимков, список непокрытых критериев и ссылки на исходные квитанции. Результаты MB4-056 и MB4-071 сохранены как входы с их измеренными ревизиями и областями действия. В частности, опубликованный хеш `packages/contracts/src/index.ts` из MB4-071 отличается от снимка текущей проверки. Её браузерное доказательство относится к исходной сборке.

## Повторение

Контур запускается на `vladimir-CompName` из корня проекта через подтверждённый профиль SSH владельца. Точные команды и хеши всех использованных снимков находятся в квитанции. Make использует отдельный Docker Compose, локальную PostgreSQL 18.6 со схемой `120_001` и сетевой namespace `none`. Имена 329 ячеек сохраняются в JSON-репортёре Vitest целиком. Конфигурация выбора двух acceptance-файлов находится в каталоге этой карточки и использует действующую конфигурацию API. [Запуск](../../.cache/messagebox-v4/MB4-057/final-20261207/run-acceptance.sh) · [Полный JSON Vitest](../../.cache/messagebox-v4/MB4-057/final-20261207/snapshot/apps/api/.cache/review-capability-matrix.json)

Два ранних снимка сохранили собственные ошибки. Первый остановился на сужении типа в rich-content и запуске `StoryPageCursors`. Второй показал незавершённое согласование аргументов `communities-adapter.ts`. На последнем снимке синтетическая сборка API и typecheck прошли. `make check` завершился кодом 2 на десяти ошибках ESLint в семи файлах rich-content и community. Эти файлы находятся в области параллельной MB4-076. SHA-256 исходных файлов сверены до копирования и после запуска. [Первый снимок](../../.cache/messagebox-v4/MB4-057/review-20261207/source-before.sha256) · [Второй снимок](../../.cache/messagebox-v4/MB4-057/recheck-20261207/source-before.sha256) · [Последний снимок](../../.cache/messagebox-v4/MB4-057/final-20261207/source-before.sha256)

</details>
