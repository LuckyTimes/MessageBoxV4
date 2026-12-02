# 0050. M39b — цены в публичном поиске
- Status: Accepted, 2026-11-02.
- Authority: поручение M39b и ответ владельца «ок» на запрет ценового фильтра гостю.
- Plan: ../plans/0039-m39b-location-search-prices.md

## Decision
Расширить GET /api/v1/public/locations optional minTotalMinor/maxTotalMinor (целые копейки строкой, до30 цифр, включительно) и optional rentalPrice в room/location DTO по plan0039. Только действительная practitioner session получает цены. Ценовой фильтр без неё возвращает403 до чтения результатов, исключая подбор цены по составу выдачи. Owner/admin private APIs и service prices не меняются.
Без start цена информационная: duration total для сравнения и отдельный hourly reference. Availability остаётся not_checked. RentalTerms разделяет проверку арендной длительности и общий referencePriceForDuration; half-up формула одна, quote сохраняет min/max. RentalSearchFacade предоставляет расчёт без SQL. Цена от — минимум по окончательным matching rooms; bounds до pagination/total.

## Consequences
Additive контракт M39a; без practitioner session поля полностью отсутствуют. Не вводятся новые зависимости/таблицы/UI. Проверки A16/A17/A32, privacy и M39a на owned DB; публичные сервисные цены не затрагиваются.
