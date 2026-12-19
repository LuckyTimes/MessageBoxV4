# Локальный HTTPS-профиль кабинета и диалога

Из каталога `prog` запустите `make -f docker/verification/dialog-ingress-b/local.mk serve`. Команда собирает приложение, создаёт синтетическую PostgreSQL и сертификат, выводит имя внутренней сети Docker и путь к сертификату. Подключите тестовый браузер к указанной сети и доверьте ему этот сертификат. Ctrl-C удаляет стенд.

| Назначение | Адрес внутри сети профиля |
| --- | --- |
| Cabinet SSO | `https://cabinet109.test:8443/embed/cabinet/launch?reference=<uuid>#code=<code>` |
| Cabinet exchange, current, logout | `https://cabinet109.test:8443/api/v1/cabinet-sso/{exchange,current,logout}` |
| Cabinet Centrifugo | `wss://cabinet109.test:8443/connection/websocket` |
| D05 ticket и renew | `https://cabinet109.test:8443/api/v1/calls/media/{ticket,renew}` |
| D05 WSS | `wss://cabinet109.test:8443/api/v1/calls/<callId>/media/ws` |
| Dialog A14 | `https://gateway084.test:8443/embed/launch?code=<code>`, `POST /api/v1/dialog-embed/exchange` |
| Синтетические родители | `https://parent-a084.test:8443/parent`, `https://parent-b084.test:9443/parent` |

Пару для запуска выдаёт доверенному backend существующий Cabinet SSO или Dialog API. Публичный GET/HEAD проверяет допуск. Обмен выполняется отдельным POST. В кабинете браузер получает code во fragment. Документ загружает существующий компонент Cabinet SSO. Centrifugo принимает подписанную кабинетную capability. Calls проверяет cookie, текущие полномочия, ticket и допуск приватного коннектора.

Для автоматической приёмки выполните `make -f docker/verification/dialog-ingress-b/local.mk verify`. Результат и очищенные наблюдения сохраняются в `.cache/messagebox-v4/MB4-109/runs/`. Команда использует временный доверенный источник для синтетической проверки WSS и отдельную фазу с приватным тестовым медиаконнектором.
