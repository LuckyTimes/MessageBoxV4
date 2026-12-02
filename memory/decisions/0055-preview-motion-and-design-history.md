# 0055 — Motion и независимая история дизайн-наборов
2026-11-04. Status: Accepted в пределах прямого запроса владельца, plan0059.
## Причина
Владелец попросил новую четвёрку концепций, сохранение истории, централизованные анимации на готовой стабильной библиотеке и улучшение Component Library.
## Решение
Motion14.9.0 (MIT, опубликован2026-10-30, старше24h) поставляется локальным browser bundle с лицензией и metadata. Источники: https://motion.dev/docs/quick-start, https://motion.dev/docs/animate, https://motion.dev/docs/layout-animations. В отличие от небольших библиотек только перестановки DOM, Motion предоставляет и animate, и animateLayout для vanillaJS; это соответствует текущим статическим макетам. Утверждение об абсолютной стабильности среди всех библиотек не делается; проверяются конкретные сценарии.
Общий motion-ui.js управляет enter/exit/dialog/focusrestore/layout и prefers-reduced-motion. Основной app package.json/lockfile не меняется.
Новый набор в отдельной artifact-папке, на новых портах и туннелях. В библиотеке наборы original-2026-11-04 и feedback-2026-11-04 имеют отдельные manifests/comments/backups/previews; ID маршрутов остаются стабильными. Старые data/auth сохранены.
## Последствия
Quick Tunnel URL временные: при смене обновлять новые manifests/CSP и README. Старые версии не перезаписывать. QA библиотеки без владельческого пароля использует fixture API, это не authenticated production HTTP.
