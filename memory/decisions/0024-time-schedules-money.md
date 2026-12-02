# 0024. М23 — локальные расписания, зоны и точное представление денег

- Status: Accepted by owner, 2026-11-01.
- Authority: «2 и 3 да»; «считаем что переводить время не будут»;
  «запиши в беклог вопрос что делать с переводом времени»; «все записывай и делай задачу».
- Related: ADR0011/0012/0015, SCH-01–05, RENT-02, plan0022, backlog B008.

## Decision
- Current product scope assumes no clock transitions for the Russian market; DST gap/fold behavior
  is deferred to B008. No special resolution UI/options or DST acceptance cases in М23.
  City IANA zones remain mandatory and distinct; this is not a fixed-offset or single-zone model.
- Local date: Gregorian YYYY-MM-DD, years0001–9999; ISO weekdays1(Monday)..7.
  Local minute: integer0..1440 divisible by15. 1440 only as interval end, meaning next date00:00.
  Start1440, negative/zero/overnight-in-one-record/off-grid/fractional intervals are invalid.
- Working intervals are half-open [start,end). Sort and merge overlap, duplicates and adjacency;
  never round boundaries or remove actual gaps. Positive intersection excludes mere touching.
- A date exception fully replaces weekly hours; [] closes it; no exception uses weekly hours.
  Duplicate dates in initial exceptions are rejected. Explicit set replaces; remove restores weekly.
  Schedule remains immutable and stores local clock values, without embedding an account or zone.
- Zone conversion: native Temporal in Node26, explicit city-supplied IANA zone, no default clock/zone.
  The technical shared port accepts local date/minute and returns epoch milliseconds;
  reverse conversion preserves seconds/milliseconds. End1440 converts via next calendar date.
  No custom seasonal-transition algorithm: native conversion is used for the supported scope;
  behavior on clock-transition dates is outside current product acceptance until B008 is resolved.
- Business schedule stays in rentals/domain. Shared only holds technical conversion types/port;
  platform/time implements it. М25 implements its own informational schedule using this ADR,
  without importing rentals/domain or mixing actual bookings into declared hours.
- Money for М26: bigint integer kopecks in domain; PostgreSQL bigint storage with technical capacity
  validation at persistence, decimal integer string in future JSON. No product price cap.
  Exact numerator/denominator and one round-half-up per ADR0012; no pricing implementation in М23.
- API tsconfig includes built-in esnext.temporal types; no dependency/package/lockfile changes.
  T01: API Vitest config with explicit aliases, Node environment and src specs;
  no-tests/focused-only acceptance is forbidden. Only schedule.spec.ts is run, plus a nonexistent
  selected filename that must return nonzero. No full suite, DB, API endpoints or deployment.

## Consequences
М23 accepts local schedule/grid/exceptions/intersections and explicit-zone conversion only.
It does not accept bookability, tariff/horizon/servicing, real bookings/manual blocks,
or complete A12/A13/A26. Clock-transition policy remains unscheduled B008.
