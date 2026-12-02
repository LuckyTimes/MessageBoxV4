# 0062. Bound public practitioner search input

- Status: Accepted within the project owner's autonomous technical-audit/all-fixes request, 2026-11-09.
- References: plan0064, ADR0049 practitioner search, SRCH-05.
- This is a technical resource limit introduced by the audit, not a previously approved product requirement.

## Decision

The public practitioner-search request accepts a strictly positive local interval of at most
527040 minutes (366 days). The ceiling matches the existing location-search duration ceiling.
Compute the interval from the supplied ISO dates and local minute values, including endMinute1440;
the search-city time zone still determines actual instants after request validation.

Reject zero, reversed and over-limit ranges with the existing HTTP400 VALIDATION_ERROR response
before resolving cities or loading practitioner candidates. This prevents an unauthenticated request
from synchronously enumerating years or millennia for every published profile.

## Compatibility

The request shape and all valid in-range searches stay unchanged, including partial overlaps,
cross-midnight searches and profile/search time-zone conversion. Formerly accepted ranges over
366 days are now rejected; clients may submit separate bounded searches. No truncation or rounding
is performed. No database, dependency, response shape or runtime configuration changes.
