# Holding media и интерфейс М17

- Status: Accepted by owner, 2026-11-01.
- Authority: «если две вкладки то перезапишем ... лишней защиты не делаем»;
  «хорошо давай такой порядок», «делай задачу».
- Related: ADR0018/0022, plans0012/0015. Уточняет ADR0018 только для holding photo consumer.

## Decision
Сначала реализовать holding-specific media prerequisite М14, затем весь доступный private М17.
М14 целиком, его all-target matrix/PDF и public visibility не объявлять готовыми по этому handoff.
Полный М17 остаётся открытым до М34 и настоящих location pages; М18 использует private readiness М17.
Следующие пакеты, deployment, commit/push не входят.

HoldingResponse расширяется photoIds (уникальный ordered UUID[], максимум5) и coverPhotoId (null/из набора).
PUT /api/v1/holdings/:id/photos принимает {photoIds,coverPhotoId}, возвращает HoldingResponse.
Нет mediaRevision/expectedRevision/targetRevision для holding, optimistic concurrency/409/retry UI.
Последнее успешно обработанное сохранение заменяет набор/порядок/cover целиком.
Общий write lock сохраняет атомарные permissions, итоговую квоту и metadata+consumer commit.
Удалённое из gallery фото того же holding можно вернуть последующим last-write-wins сохранением:
retired bytes сохраняются; media ID другого owner/target/purpose либо discarded всегда отклоняется.
Без explicit cover используется первое фото; при удалении explicit cover UI сохраняет null.
Кнопки «Выше»/«Ниже» и выбор обложки, без DnD dependency.

Holding upload использует POST /api/v1/media/uploads, поля targetKind=holding,targetId,purpose=photo и file.
Принимаются JPEG/PNG/WebP по ADR0018, до5_000_000 исходных bytes, полное decode/reencode без metadata.
Для этой ступени нужен sharp; qpdf/PDF остаются отдельному practitioner foundation.
Общие media types включают согласованные target kinds, HTTP пока принимает только готовый holding target.
Staged читается uploader/admin, attached — владелец/admin после проверки актуальной ссылки holding;
retired/discarded/guest/foreign не получают bytes. Public чтение закрыто до М34.
UploaderAccountId сохраняется отдельно от ownerAccountId для stage/discard permissions.
Прикрепление/retire и holding IDs — одна UoW; filesystem/decode только вне write lock.
No automatic GC, no synchronous unlink bytes. Staged discard — явное действие.
Last-write-wins не отменяет guards, server limits, validation и атомарность.

## Scope and verification
М14 выполняет существующие S02–S06b по необходимости holding, S04 persistent resource,
S05a только sharp с проверкой версии/license/installed types/runtime; новые holding-specific probes.
S06c/S07 all-target и S08 остаются открытыми. Точные implementation scopes уточнены в plan0015.
М17: schema/model/operations, editor+photos+private view, навигация, общие UI-kit components/Storybook.
Owned DB/API/browser checks: foreign IDs/permissions,0/1/5/6,stream/format/size,rollback,
две вкладки last-write-wins,cover/order,restart,storage preservation. Новых test frameworks нет.
Все операции только taskstree-local через SSH в TakeRoom; Node/pnpm/tooling — Docker/Make.
Demo DB/images не изменять; controlled runtime image acceptance запускается отдельно от demo deployment.

## Implementation gate update
Data/private UI часть М17 проверена, media implementation не принята как готовая функция.
В0021 появилось новое owner steering «Оставить медиа заблокированными» (APNG detector declined).
Уточнение области запрета для holding запрошено; до ответа media runtime/consumer не запускать.
Last-write-wins/cover policy этого ADR остаётся принятой; public gate М34/location pages открыт.

## Publication scope — 2026-11-02
В первый М17 commit входит проверенная data/private UI часть на М16, без фото contracts/model/DDL/runtime.
Gallery policy остаётся принятой для последующего media consumer; этот коммит его не открывает.
