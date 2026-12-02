# 0048. UI и read API связей
- Status: Accepted
- Date: 2026-11-02
- Scope: plan0037, М38
Владелец согласовал полный план после вопроса о новых API.
Сохраняем mutations М37. Добавляем private location picker/detail presentation и
двусторонние public approved links согласно plan0037. Effective visibility проверяется
через PublicationStateService, facade границы сохраняются; private история не попадает
в public DTO. Pagination применяется после visibility/pair filtering.
Используем существующие UI-kit/React Query/Storybook, без новых зависимостей и миграций.
Public route shells используют существующий public page API; каталоги М40/М41b отдельно.
