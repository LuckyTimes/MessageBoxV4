# Трассировка сохранения функций и проверок

202 пункта статического аудита → требования ТЗ → будущие задачи. Покрытие означает наличие плановой работы, а не реализованный или проверенный V4. Полные доказательства и ограничения находятся в семи исходных отчётах.

| Audit ID | Источник | Требования | Задачи |
|---|---|---|---|
| UI-001 | [01-ui.md](audit/01-ui.md) | FR-001, FR-002, FR-014, FR-015, FR-026, FR-028 | [MB4-026](tasks/MB4-026.md), [MB4-068](tasks/MB4-068.md), [MB4-080](tasks/MB4-080.md), [MB4-098](tasks/MB4-098.md) |
| UI-002 | [01-ui.md](audit/01-ui.md) | FR-002, FR-014, FR-015, FR-025 | [MB4-018](tasks/MB4-018.md), [MB4-068](tasks/MB4-068.md) |
| UI-003 | [01-ui.md](audit/01-ui.md) | FR-005, FR-011 | [MB4-034](tasks/MB4-034.md), [MB4-070](tasks/MB4-070.md) |
| UI-004 | [01-ui.md](audit/01-ui.md) | FR-005, FR-011 | [MB4-034](tasks/MB4-034.md), [MB4-070](tasks/MB4-070.md) |
| UI-005 | [01-ui.md](audit/01-ui.md) | FR-001, FR-005, FR-011, FR-028 | [MB4-002](tasks/MB4-002.md), [MB4-034](tasks/MB4-034.md), [MB4-070](tasks/MB4-070.md) |
| UI-006 | [01-ui.md](audit/01-ui.md) | FR-008 | [MB4-033](tasks/MB4-033.md), [MB4-071](tasks/MB4-071.md) |
| UI-007 | [01-ui.md](audit/01-ui.md) | FR-001, FR-004, FR-005, FR-006, FR-008, FR-028 | [MB4-054](tasks/MB4-054.md), [MB4-057](tasks/MB4-057.md), [MB4-071](tasks/MB4-071.md) |
| UI-008 | [01-ui.md](audit/01-ui.md) | FR-001, FR-005, FR-011, FR-022, FR-028 | [MB4-035](tasks/MB4-035.md), [MB4-043](tasks/MB4-043.md), [MB4-072](tasks/MB4-072.md) |
| UI-009 | [01-ui.md](audit/01-ui.md) | FR-001, FR-005, FR-011, FR-021, FR-022, FR-028 | [MB4-036](tasks/MB4-036.md), [MB4-043](tasks/MB4-043.md), [MB4-072](tasks/MB4-072.md) |
| UI-010 | [01-ui.md](audit/01-ui.md) | FR-005, FR-011, FR-021, FR-022 | [MB4-036](tasks/MB4-036.md), [MB4-072](tasks/MB4-072.md) |
| UI-011 | [01-ui.md](audit/01-ui.md) | FR-001, FR-005, FR-008, FR-011, FR-028 | [MB4-037](tasks/MB4-037.md), [MB4-043](tasks/MB4-043.md), [MB4-071](tasks/MB4-071.md) |
| UI-012 | [01-ui.md](audit/01-ui.md) | FR-008 | [MB4-033](tasks/MB4-033.md), [MB4-071](tasks/MB4-071.md) |
| UI-013 | [01-ui.md](audit/01-ui.md) | FR-005, FR-006, FR-007, FR-027 | [MB4-038](tasks/MB4-038.md), [MB4-048](tasks/MB4-048.md), [MB4-073](tasks/MB4-073.md) |
| UI-014 | [01-ui.md](audit/01-ui.md) | FR-005, FR-006, FR-007 | [MB4-038](tasks/MB4-038.md), [MB4-073](tasks/MB4-073.md) |
| UI-015 | [01-ui.md](audit/01-ui.md) | FR-004, FR-005, FR-006, FR-007, FR-027, FR-028 | [MB4-038](tasks/MB4-038.md), [MB4-041](tasks/MB4-041.md), [MB4-047](tasks/MB4-047.md), [MB4-048](tasks/MB4-048.md), [MB4-056](tasks/MB4-056.md), [MB4-073](tasks/MB4-073.md) |
| UI-016 | [01-ui.md](audit/01-ui.md) | FR-004, FR-005, FR-006, FR-007 | [MB4-039](tasks/MB4-039.md), [MB4-050](tasks/MB4-050.md), [MB4-073](tasks/MB4-073.md) |
| UI-017 | [01-ui.md](audit/01-ui.md) | FR-004, FR-006, FR-027, FR-028 | [MB4-040](tasks/MB4-040.md), [MB4-041](tasks/MB4-041.md), [MB4-047](tasks/MB4-047.md), [MB4-056](tasks/MB4-056.md), [MB4-074](tasks/MB4-074.md) |
| UI-018 | [01-ui.md](audit/01-ui.md) | FR-005, FR-006, FR-007 | [MB4-039](tasks/MB4-039.md), [MB4-073](tasks/MB4-073.md) |
| UI-019 | [01-ui.md](audit/01-ui.md) | FR-006, FR-027 | [MB4-040](tasks/MB4-040.md), [MB4-074](tasks/MB4-074.md) |
| UI-020 | [01-ui.md](audit/01-ui.md) | FR-006, FR-026 | [MB4-058](tasks/MB4-058.md), [MB4-075](tasks/MB4-075.md) |
| UI-021 | [01-ui.md](audit/01-ui.md) | FR-006 | [MB4-074](tasks/MB4-074.md) |
| UI-022 | [01-ui.md](audit/01-ui.md) | FR-006 | [MB4-074](tasks/MB4-074.md) |
| UI-023 | [01-ui.md](audit/01-ui.md) | FR-006 | [MB4-060](tasks/MB4-060.md), [MB4-075](tasks/MB4-075.md) |
| UI-024 | [01-ui.md](audit/01-ui.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-058](tasks/MB4-058.md), [MB4-059](tasks/MB4-059.md), [MB4-066](tasks/MB4-066.md), [MB4-075](tasks/MB4-075.md) |
| UI-025 | [01-ui.md](audit/01-ui.md) | FR-006, FR-026 | [MB4-059](tasks/MB4-059.md), [MB4-075](tasks/MB4-075.md) |
| UI-026 | [01-ui.md](audit/01-ui.md) | FR-009 | [MB4-061](tasks/MB4-061.md), [MB4-076](tasks/MB4-076.md) |
| UI-027 | [01-ui.md](audit/01-ui.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-061](tasks/MB4-061.md), [MB4-066](tasks/MB4-066.md), [MB4-076](tasks/MB4-076.md) |
| UI-028 | [01-ui.md](audit/01-ui.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-062](tasks/MB4-062.md), [MB4-066](tasks/MB4-066.md), [MB4-076](tasks/MB4-076.md) |
| UI-029 | [01-ui.md](audit/01-ui.md) | FR-004, FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-011](tasks/MB4-011.md), [MB4-063](tasks/MB4-063.md), [MB4-065](tasks/MB4-065.md), [MB4-066](tasks/MB4-066.md), [MB4-077](tasks/MB4-077.md) |
| UI-030 | [01-ui.md](audit/01-ui.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-063](tasks/MB4-063.md), [MB4-064](tasks/MB4-064.md), [MB4-066](tasks/MB4-066.md), [MB4-077](tasks/MB4-077.md) |
| UI-031 | [01-ui.md](audit/01-ui.md) | FR-010 | [MB4-065](tasks/MB4-065.md), [MB4-077](tasks/MB4-077.md) |
| UI-032 | [01-ui.md](audit/01-ui.md) | FR-001, FR-005, FR-011, FR-022, FR-028 | [MB4-042](tasks/MB4-042.md), [MB4-043](tasks/MB4-043.md), [MB4-072](tasks/MB4-072.md) |
| UI-033 | [01-ui.md](audit/01-ui.md) | FR-004, FR-022 | [MB4-045](tasks/MB4-045.md), [MB4-078](tasks/MB4-078.md) |
| UI-034 | [01-ui.md](audit/01-ui.md) | FR-004, FR-006, FR-022, FR-026 | [MB4-046](tasks/MB4-046.md), [MB4-049](tasks/MB4-049.md), [MB4-050](tasks/MB4-050.md), [MB4-051](tasks/MB4-051.md), [MB4-078](tasks/MB4-078.md) |
| UI-035 | [01-ui.md](audit/01-ui.md) | FR-001, FR-004, FR-006, FR-009, FR-010, FR-022, FR-026, FR-027, FR-028 | [MB4-011](tasks/MB4-011.md), [MB4-044](tasks/MB4-044.md), [MB4-045](tasks/MB4-045.md), [MB4-049](tasks/MB4-049.md), [MB4-051](tasks/MB4-051.md), [MB4-052](tasks/MB4-052.md), [MB4-055](tasks/MB4-055.md), [MB4-056](tasks/MB4-056.md), [MB4-057](tasks/MB4-057.md), [MB4-078](tasks/MB4-078.md) |
| UI-036 | [01-ui.md](audit/01-ui.md) | FR-004, FR-022 | [MB4-052](tasks/MB4-052.md), [MB4-078](tasks/MB4-078.md) |
| UI-037 | [01-ui.md](audit/01-ui.md) | FR-004, FR-006, FR-022 | [MB4-050](tasks/MB4-050.md), [MB4-078](tasks/MB4-078.md) |
| UI-038 | [01-ui.md](audit/01-ui.md) | FR-003, FR-011, FR-014, FR-016, FR-022 | [MB4-025](tasks/MB4-025.md), [MB4-028](tasks/MB4-028.md), [MB4-032](tasks/MB4-032.md), [MB4-069](tasks/MB4-069.md) |
| UI-039 | [01-ui.md](audit/01-ui.md) | FR-003, FR-011, FR-014, FR-016, FR-022 | [MB4-028](tasks/MB4-028.md), [MB4-032](tasks/MB4-032.md), [MB4-069](tasks/MB4-069.md) |
| UI-040 | [01-ui.md](audit/01-ui.md) | FR-012, FR-017, FR-018 | [MB4-081](tasks/MB4-081.md), [MB4-088](tasks/MB4-088.md) |
| UI-041 | [01-ui.md](audit/01-ui.md) | FR-013, FR-020, FR-021 | [MB4-083](tasks/MB4-083.md), [MB4-086](tasks/MB4-086.md) |
| UI-042 | [01-ui.md](audit/01-ui.md) | FR-013, FR-017, FR-018, FR-019, FR-020, FR-021, FR-026, FR-028 | [MB4-086](tasks/MB4-086.md), [MB4-089](tasks/MB4-089.md) |
| UI-043 | [01-ui.md](audit/01-ui.md) | FR-006, FR-007, FR-010, FR-015, FR-021, FR-022, FR-025, FR-026, FR-027, FR-028 | [MB4-007](tasks/MB4-007.md), [MB4-029](tasks/MB4-029.md), [MB4-053](tasks/MB4-053.md), [MB4-079](tasks/MB4-079.md), [MB4-097](tasks/MB4-097.md) |
| UI-044 | [01-ui.md](audit/01-ui.md) | FR-025, FR-028 | [MB4-008](tasks/MB4-008.md), [MB4-067](tasks/MB4-067.md) |
| UI-045 | [01-ui.md](audit/01-ui.md) | FR-001, FR-025, FR-028 | [MB4-008](tasks/MB4-008.md), [MB4-067](tasks/MB4-067.md), [MB4-080](tasks/MB4-080.md), [MB4-098](tasks/MB4-098.md) |
| BE-001 | [02-backend.md](audit/02-backend.md) | FR-002, FR-011, FR-021, FR-026 | [MB4-026](tasks/MB4-026.md), [MB4-027](tasks/MB4-027.md) |
| BE-002 | [02-backend.md](audit/02-backend.md) | FR-003, FR-016 | [MB4-025](tasks/MB4-025.md) |
| BE-003 | [02-backend.md](audit/02-backend.md) | FR-008 | [MB4-033](tasks/MB4-033.md) |
| BE-004 | [02-backend.md](audit/02-backend.md) | FR-005, FR-011 | [MB4-034](tasks/MB4-034.md) |
| BE-005 | [02-backend.md](audit/02-backend.md) | FR-005, FR-011 | [MB4-034](tasks/MB4-034.md) |
| BE-006 | [02-backend.md](audit/02-backend.md) | FR-005, FR-008 | [MB4-054](tasks/MB4-054.md) |
| BE-007 | [02-backend.md](audit/02-backend.md) | FR-006, FR-007, FR-027 | [MB4-048](tasks/MB4-048.md) |
| BE-008 | [02-backend.md](audit/02-backend.md) | FR-005, FR-008, FR-011 | [MB4-037](tasks/MB4-037.md) |
| BE-009 | [02-backend.md](audit/02-backend.md) | FR-003, FR-011 | [MB4-028](tasks/MB4-028.md) |
| BE-010 | [02-backend.md](audit/02-backend.md) | FR-001, FR-011, FR-021, FR-028 | [MB4-027](tasks/MB4-027.md), [MB4-043](tasks/MB4-043.md) |
| BE-011 | [02-backend.md](audit/02-backend.md) | FR-005, FR-011 | [MB4-035](tasks/MB4-035.md) |
| BE-012 | [02-backend.md](audit/02-backend.md) | FR-001, FR-011, FR-021, FR-028 | [MB4-036](tasks/MB4-036.md), [MB4-043](tasks/MB4-043.md) |
| BE-013 | [02-backend.md](audit/02-backend.md) | FR-003, FR-006, FR-011, FR-027 | [MB4-028](tasks/MB4-028.md), [MB4-047](tasks/MB4-047.md) |
| BE-014 | [02-backend.md](audit/02-backend.md) | FR-006, FR-027 | [MB4-040](tasks/MB4-040.md) |
| BE-015 | [02-backend.md](audit/02-backend.md) | FR-001, FR-006, FR-011, FR-027, FR-028 | [MB4-040](tasks/MB4-040.md), [MB4-043](tasks/MB4-043.md) |
| BE-016 | [02-backend.md](audit/02-backend.md) | FR-004, FR-006, FR-027, FR-028 | [MB4-047](tasks/MB4-047.md), [MB4-056](tasks/MB4-056.md) |
| BE-017 | [02-backend.md](audit/02-backend.md) | FR-006, FR-027 | [MB4-041](tasks/MB4-041.md) |
| BE-018 | [02-backend.md](audit/02-backend.md) | FR-004, FR-006, FR-027, FR-028 | [MB4-041](tasks/MB4-041.md), [MB4-056](tasks/MB4-056.md) |
| BE-019 | [02-backend.md](audit/02-backend.md) | FR-004, FR-006, FR-007, FR-027, FR-028 | [MB4-048](tasks/MB4-048.md), [MB4-056](tasks/MB4-056.md) |
| BE-020 | [02-backend.md](audit/02-backend.md) | FR-006, FR-007, FR-027 | [MB4-048](tasks/MB4-048.md) |
| BE-021 | [02-backend.md](audit/02-backend.md) | FR-005, FR-006 | [MB4-038](tasks/MB4-038.md) |
| BE-022 | [02-backend.md](audit/02-backend.md) | FR-006, FR-007 | [MB4-039](tasks/MB4-039.md) |
| BE-023 | [02-backend.md](audit/02-backend.md) | FR-006, FR-007 | [MB4-039](tasks/MB4-039.md) |
| BE-024 | [02-backend.md](audit/02-backend.md) | FR-006, FR-007 | [MB4-039](tasks/MB4-039.md) |
| BE-025 | [02-backend.md](audit/02-backend.md) | FR-006, FR-026 | [MB4-058](tasks/MB4-058.md), [MB4-059](tasks/MB4-059.md) |
| BE-026 | [02-backend.md](audit/02-backend.md) | FR-006 | [MB4-060](tasks/MB4-060.md) |
| BE-027 | [02-backend.md](audit/02-backend.md) | FR-009 | [MB4-061](tasks/MB4-061.md) |
| BE-028 | [02-backend.md](audit/02-backend.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-061](tasks/MB4-061.md), [MB4-066](tasks/MB4-066.md) |
| BE-029 | [02-backend.md](audit/02-backend.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-059](tasks/MB4-059.md), [MB4-066](tasks/MB4-066.md) |
| BE-030 | [02-backend.md](audit/02-backend.md) | FR-001, FR-005, FR-011, FR-022, FR-028 | [MB4-042](tasks/MB4-042.md), [MB4-043](tasks/MB4-043.md) |
| BE-031 | [02-backend.md](audit/02-backend.md) | FR-004 | [MB4-045](tasks/MB4-045.md) |
| BE-032 | [02-backend.md](audit/02-backend.md) | FR-004, FR-006 | [MB4-050](tasks/MB4-050.md) |
| BE-033 | [02-backend.md](audit/02-backend.md) | FR-004, FR-022, FR-026, FR-027 | [MB4-022](tasks/MB4-022.md), [MB4-052](tasks/MB4-052.md) |
| BE-034 | [02-backend.md](audit/02-backend.md) | FR-007, FR-027 | [MB4-053](tasks/MB4-053.md) |
| BE-035 | [02-backend.md](audit/02-backend.md) | FR-009 | [MB4-062](tasks/MB4-062.md) |
| BE-036 | [02-backend.md](audit/02-backend.md) | FR-009 | [MB4-061](tasks/MB4-061.md) |
| BE-037 | [02-backend.md](audit/02-backend.md) | FR-009 | [MB4-061](tasks/MB4-061.md) |
| BE-038 | [02-backend.md](audit/02-backend.md) | FR-010, FR-026 | [MB4-063](tasks/MB4-063.md), [MB4-064](tasks/MB4-064.md) |
| BE-039 | [02-backend.md](audit/02-backend.md) | FR-010 | [MB4-065](tasks/MB4-065.md) |
| BE-040 | [02-backend.md](audit/02-backend.md) | FR-013, FR-020, FR-021 | [MB4-083](tasks/MB4-083.md), [MB4-086](tasks/MB4-086.md) |
| BE-041 | [02-backend.md](audit/02-backend.md) | FR-022, FR-026 | [MB4-101](tasks/MB4-101.md) |
| CH-001 | [03-connectors.md](audit/03-connectors.md) | FR-004, FR-006, FR-009, FR-010, FR-015, FR-026 | [MB4-030](tasks/MB4-030.md), [MB4-044](tasks/MB4-044.md) |
| CH-002 | [03-connectors.md](audit/03-connectors.md) | FR-004, FR-026 | [MB4-045](tasks/MB4-045.md), [MB4-046](tasks/MB4-046.md) |
| CH-003 | [03-connectors.md](audit/03-connectors.md) | FR-004, FR-026 | [MB4-046](tasks/MB4-046.md) |
| CH-004 | [03-connectors.md](audit/03-connectors.md) | FR-004, FR-023, FR-026, FR-028 | [MB4-046](tasks/MB4-046.md), [MB4-090](tasks/MB4-090.md), [MB4-093](tasks/MB4-093.md) |
| CH-005 | [03-connectors.md](audit/03-connectors.md) | FR-005, FR-008 | [MB4-054](tasks/MB4-054.md) |
| CH-006 | [03-connectors.md](audit/03-connectors.md) | FR-004, FR-006, FR-027 | [MB4-040](tasks/MB4-040.md), [MB4-049](tasks/MB4-049.md), [MB4-050](tasks/MB4-050.md), [MB4-051](tasks/MB4-051.md) |
| CH-007 | [03-connectors.md](audit/03-connectors.md) | FR-006, FR-026, FR-027 | [MB4-040](tasks/MB4-040.md), [MB4-058](tasks/MB4-058.md) |
| CH-008 | [03-connectors.md](audit/03-connectors.md) | FR-006, FR-007, FR-027 | [MB4-048](tasks/MB4-048.md) |
| CH-009 | [03-connectors.md](audit/03-connectors.md) | FR-006, FR-009, FR-026 | [MB4-058](tasks/MB4-058.md), [MB4-061](tasks/MB4-061.md) |
| CH-010 | [03-connectors.md](audit/03-connectors.md) | FR-009 | [MB4-061](tasks/MB4-061.md) |
| CH-011 | [03-connectors.md](audit/03-connectors.md) | FR-006, FR-007, FR-023, FR-027 | [MB4-048](tasks/MB4-048.md), [MB4-090](tasks/MB4-090.md) |
| CH-012 | [03-connectors.md](audit/03-connectors.md) | FR-004, FR-006, FR-007, FR-027, FR-028 | [MB4-048](tasks/MB4-048.md), [MB4-056](tasks/MB4-056.md) |
| CH-013 | [03-connectors.md](audit/03-connectors.md) | FR-004, FR-006, FR-027, FR-028 | [MB4-047](tasks/MB4-047.md), [MB4-056](tasks/MB4-056.md) |
| CH-014 | [03-connectors.md](audit/03-connectors.md) | FR-006, FR-007, FR-027 | [MB4-039](tasks/MB4-039.md), [MB4-041](tasks/MB4-041.md) |
| CH-015 | [03-connectors.md](audit/03-connectors.md) | FR-009 | [MB4-061](tasks/MB4-061.md) |
| CH-016 | [03-connectors.md](audit/03-connectors.md) | FR-009 | [MB4-062](tasks/MB4-062.md) |
| CH-017 | [03-connectors.md](audit/03-connectors.md) | FR-009 | [MB4-061](tasks/MB4-061.md) |
| CH-018 | [03-connectors.md](audit/03-connectors.md) | FR-001, FR-004, FR-006, FR-009, FR-010, FR-028 | [MB4-063](tasks/MB4-063.md), [MB4-065](tasks/MB4-065.md), [MB4-103](tasks/MB4-103.md) |
| CH-019 | [03-connectors.md](audit/03-connectors.md) | FR-010, FR-026 | [MB4-064](tasks/MB4-064.md) |
| CH-020 | [03-connectors.md](audit/03-connectors.md) | FR-010 | [MB4-065](tasks/MB4-065.md) |
| CH-021 | [03-connectors.md](audit/03-connectors.md) | FR-004, FR-006, FR-026, FR-027, FR-028 | [MB4-046](tasks/MB4-046.md), [MB4-056](tasks/MB4-056.md) |
| CH-022 | [03-connectors.md](audit/03-connectors.md) | FR-004, FR-006, FR-026, FR-027, FR-028 | [MB4-056](tasks/MB4-056.md), [MB4-058](tasks/MB4-058.md), [MB4-059](tasks/MB4-059.md) |
| CH-023 | [03-connectors.md](audit/03-connectors.md) | FR-004, FR-010, FR-022, FR-025, FR-026 | [MB4-055](tasks/MB4-055.md), [MB4-102](tasks/MB4-102.md) |
| CH-024 | [03-connectors.md](audit/03-connectors.md) | FR-004, FR-006, FR-022 | [MB4-050](tasks/MB4-050.md), [MB4-078](tasks/MB4-078.md) |
| CH-025 | [03-connectors.md](audit/03-connectors.md) | FR-022, FR-026 | [MB4-101](tasks/MB4-101.md) |
| CH-026 | [03-connectors.md](audit/03-connectors.md) | FR-006, FR-009, FR-023, FR-026 | [MB4-058](tasks/MB4-058.md), [MB4-061](tasks/MB4-061.md), [MB4-090](tasks/MB4-090.md) |
| INT-001 | [04-integration-security.md](audit/04-integration-security.md) | FR-001, FR-004, FR-014, FR-015, FR-016, FR-021, FR-023, FR-024, FR-025, FR-026, FR-028 | [MB4-003](tasks/MB4-003.md), [MB4-010](tasks/MB4-010.md), [MB4-020](tasks/MB4-020.md), [MB4-023](tasks/MB4-023.md), [MB4-024](tasks/MB4-024.md), [MB4-031](tasks/MB4-031.md), [MB4-046](tasks/MB4-046.md), [MB4-069](tasks/MB4-069.md), [MB4-090](tasks/MB4-090.md), [MB4-096](tasks/MB4-096.md), [MB4-098](tasks/MB4-098.md) |
| INT-002 | [04-integration-security.md](audit/04-integration-security.md) | FR-003, FR-011, FR-014, FR-015, FR-016, FR-021, FR-026 | [MB4-004](tasks/MB4-004.md), [MB4-024](tasks/MB4-024.md), [MB4-025](tasks/MB4-025.md), [MB4-031](tasks/MB4-031.md) |
| INT-003 | [04-integration-security.md](audit/04-integration-security.md) | FR-002, FR-015, FR-017, FR-018, FR-021, FR-026 | [MB4-005](tasks/MB4-005.md), [MB4-026](tasks/MB4-026.md), [MB4-029](tasks/MB4-029.md) |
| INT-004 | [04-integration-security.md](audit/04-integration-security.md) | FR-001, FR-003, FR-011, FR-015, FR-016, FR-021, FR-026, FR-028 | [MB4-004](tasks/MB4-004.md), [MB4-027](tasks/MB4-027.md), [MB4-028](tasks/MB4-028.md), [MB4-031](tasks/MB4-031.md), [MB4-043](tasks/MB4-043.md) |
| INT-005 | [04-integration-security.md](audit/04-integration-security.md) | FR-002, FR-012, FR-013, FR-017, FR-018, FR-019, FR-020, FR-021, FR-026, FR-028 | [MB4-005](tasks/MB4-005.md), [MB4-081](tasks/MB4-081.md), [MB4-082](tasks/MB4-082.md), [MB4-089](tasks/MB4-089.md) |
| INT-006 | [04-integration-security.md](audit/04-integration-security.md) | FR-013, FR-017, FR-018, FR-019, FR-020, FR-021, FR-026, FR-028 | [MB4-082](tasks/MB4-082.md), [MB4-083](tasks/MB4-083.md), [MB4-089](tasks/MB4-089.md) |
| INT-007 | [04-integration-security.md](audit/04-integration-security.md) | FR-006, FR-011, FR-013, FR-015, FR-016, FR-017, FR-018, FR-019, FR-020, FR-021, FR-026, FR-028 | [MB4-027](tasks/MB4-027.md), [MB4-030](tasks/MB4-030.md), [MB4-031](tasks/MB4-031.md), [MB4-058](tasks/MB4-058.md), [MB4-059](tasks/MB4-059.md), [MB4-083](tasks/MB4-083.md), [MB4-089](tasks/MB4-089.md), [MB4-096](tasks/MB4-096.md) |
| INT-008 | [04-integration-security.md](audit/04-integration-security.md) | FR-012, FR-017, FR-018 | [MB4-081](tasks/MB4-081.md), [MB4-088](tasks/MB4-088.md) |
| INT-009 | [04-integration-security.md](audit/04-integration-security.md) | FR-001, FR-005, FR-008, FR-011, FR-013, FR-017, FR-018, FR-019, FR-020, FR-021, FR-026, FR-028 | [MB4-002](tasks/MB4-002.md), [MB4-037](tasks/MB4-037.md), [MB4-083](tasks/MB4-083.md), [MB4-086](tasks/MB4-086.md), [MB4-089](tasks/MB4-089.md) |
| INT-010 | [04-integration-security.md](audit/04-integration-security.md) | FR-002, FR-012, FR-013, FR-017, FR-018, FR-019, FR-020, FR-021, FR-025, FR-026, FR-028 | [MB4-005](tasks/MB4-005.md), [MB4-006](tasks/MB4-006.md), [MB4-019](tasks/MB4-019.md), [MB4-082](tasks/MB4-082.md), [MB4-085](tasks/MB4-085.md), [MB4-087](tasks/MB4-087.md), [MB4-088](tasks/MB4-088.md), [MB4-089](tasks/MB4-089.md) |
| INT-011 | [04-integration-security.md](audit/04-integration-security.md) | FR-013, FR-015, FR-017, FR-018, FR-019, FR-020, FR-021, FR-026, FR-028 | [MB4-084](tasks/MB4-084.md), [MB4-085](tasks/MB4-085.md), [MB4-089](tasks/MB4-089.md), [MB4-096](tasks/MB4-096.md) |
| INT-012 | [04-integration-security.md](audit/04-integration-security.md) | FR-007, FR-013, FR-015, FR-017, FR-018, FR-019, FR-020, FR-021, FR-022, FR-026, FR-027, FR-028 | [MB4-012](tasks/MB4-012.md), [MB4-029](tasks/MB4-029.md), [MB4-053](tasks/MB4-053.md), [MB4-079](tasks/MB4-079.md), [MB4-086](tasks/MB4-086.md), [MB4-089](tasks/MB4-089.md), [MB4-097](tasks/MB4-097.md) |
| INT-013 | [04-integration-security.md](audit/04-integration-security.md) | FR-006, FR-007, FR-009, FR-010, FR-013, FR-015, FR-017, FR-018, FR-019, FR-020, FR-021, FR-025, FR-026, FR-028 | [MB4-007](tasks/MB4-007.md), [MB4-029](tasks/MB4-029.md), [MB4-063](tasks/MB4-063.md), [MB4-064](tasks/MB4-064.md), [MB4-066](tasks/MB4-066.md), [MB4-084](tasks/MB4-084.md), [MB4-089](tasks/MB4-089.md), [MB4-096](tasks/MB4-096.md) |
| INT-014 | [04-integration-security.md](audit/04-integration-security.md) | FR-012, FR-015, FR-016, FR-017, FR-021, FR-022, FR-026, FR-027, FR-028 | [MB4-012](tasks/MB4-012.md), [MB4-022](tasks/MB4-022.md), [MB4-032](tasks/MB4-032.md), [MB4-081](tasks/MB4-081.md), [MB4-096](tasks/MB4-096.md) |
| OPS-001 | [05-data-operations.md](audit/05-data-operations.md) | FR-015, FR-023, FR-025 | [MB4-020](tasks/MB4-020.md), [MB4-090](tasks/MB4-090.md), [MB4-092](tasks/MB4-092.md) |
| OPS-002 | [05-data-operations.md](audit/05-data-operations.md) | FR-023 | [MB4-090](tasks/MB4-090.md), [MB4-092](tasks/MB4-092.md) |
| OPS-003 | [05-data-operations.md](audit/05-data-operations.md) | FR-023, FR-028 | [MB4-090](tasks/MB4-090.md), [MB4-093](tasks/MB4-093.md) |
| OPS-004 | [05-data-operations.md](audit/05-data-operations.md) | FR-005, FR-008, FR-011, FR-023, FR-028 | [MB4-037](tasks/MB4-037.md), [MB4-090](tasks/MB4-090.md), [MB4-093](tasks/MB4-093.md) |
| OPS-005 | [05-data-operations.md](audit/05-data-operations.md) | FR-006, FR-023, FR-024, FR-027 | [MB4-047](tasks/MB4-047.md), [MB4-090](tasks/MB4-090.md), [MB4-092](tasks/MB4-092.md), [MB4-094](tasks/MB4-094.md) |
| OPS-006 | [05-data-operations.md](audit/05-data-operations.md) | FR-006, FR-007, FR-023, FR-024, FR-027, FR-028 | [MB4-048](tasks/MB4-048.md), [MB4-090](tasks/MB4-090.md), [MB4-093](tasks/MB4-093.md), [MB4-095](tasks/MB4-095.md) |
| OPS-007 | [05-data-operations.md](audit/05-data-operations.md) | FR-006, FR-023, FR-024, FR-026 | [MB4-058](tasks/MB4-058.md), [MB4-090](tasks/MB4-090.md), [MB4-091](tasks/MB4-091.md), [MB4-092](tasks/MB4-092.md) |
| OPS-008 | [05-data-operations.md](audit/05-data-operations.md) | FR-004, FR-023, FR-024, FR-026, FR-028 | [MB4-046](tasks/MB4-046.md), [MB4-090](tasks/MB4-090.md), [MB4-091](tasks/MB4-091.md), [MB4-093](tasks/MB4-093.md) |
| OPS-009 | [05-data-operations.md](audit/05-data-operations.md) | FR-004, FR-023, FR-024, FR-026, FR-028 | [MB4-046](tasks/MB4-046.md), [MB4-090](tasks/MB4-090.md), [MB4-091](tasks/MB4-091.md), [MB4-093](tasks/MB4-093.md) |
| OPS-010 | [05-data-operations.md](audit/05-data-operations.md) | FR-004, FR-023, FR-024, FR-026, FR-028 | [MB4-046](tasks/MB4-046.md), [MB4-090](tasks/MB4-090.md), [MB4-091](tasks/MB4-091.md), [MB4-093](tasks/MB4-093.md) |
| OPS-011 | [05-data-operations.md](audit/05-data-operations.md) | FR-005, FR-022, FR-023, FR-028 | [MB4-042](tasks/MB4-042.md), [MB4-090](tasks/MB4-090.md), [MB4-092](tasks/MB4-092.md), [MB4-093](tasks/MB4-093.md) |
| OPS-012 | [05-data-operations.md](audit/05-data-operations.md) | FR-009, FR-023, FR-028 | [MB4-061](tasks/MB4-061.md), [MB4-090](tasks/MB4-090.md), [MB4-093](tasks/MB4-093.md) |
| OPS-013 | [05-data-operations.md](audit/05-data-operations.md) | FR-006, FR-007, FR-009, FR-023, FR-028 | [MB4-039](tasks/MB4-039.md), [MB4-062](tasks/MB4-062.md), [MB4-090](tasks/MB4-090.md), [MB4-093](tasks/MB4-093.md) |
| OPS-014 | [05-data-operations.md](audit/05-data-operations.md) | FR-002, FR-012, FR-017, FR-023, FR-026, FR-028 | [MB4-026](tasks/MB4-026.md), [MB4-081](tasks/MB4-081.md), [MB4-090](tasks/MB4-090.md), [MB4-093](tasks/MB4-093.md) |
| OPS-015 | [05-data-operations.md](audit/05-data-operations.md) | FR-010, FR-023, FR-024 | [MB4-063](tasks/MB4-063.md), [MB4-065](tasks/MB4-065.md), [MB4-090](tasks/MB4-090.md), [MB4-095](tasks/MB4-095.md) |
| OPS-016 | [05-data-operations.md](audit/05-data-operations.md) | FR-004, FR-023, FR-024, FR-026 | [MB4-046](tasks/MB4-046.md), [MB4-090](tasks/MB4-090.md), [MB4-091](tasks/MB4-091.md) |
| OPS-017 | [05-data-operations.md](audit/05-data-operations.md) | FR-004, FR-010, FR-022, FR-024, FR-025, FR-026 | [MB4-055](tasks/MB4-055.md), [MB4-095](tasks/MB4-095.md), [MB4-102](tasks/MB4-102.md) |
| OPS-018 | [05-data-operations.md](audit/05-data-operations.md) | FR-007, FR-023, FR-024, FR-027 | [MB4-053](tasks/MB4-053.md), [MB4-090](tasks/MB4-090.md), [MB4-095](tasks/MB4-095.md) |
| OPS-019 | [05-data-operations.md](audit/05-data-operations.md) | FR-006, FR-007, FR-022, FR-023, FR-026, FR-027 | [MB4-048](tasks/MB4-048.md), [MB4-090](tasks/MB4-090.md), [MB4-101](tasks/MB4-101.md) |
| OPS-020 | [05-data-operations.md](audit/05-data-operations.md) | FR-023, FR-024 | [MB4-091](tasks/MB4-091.md), [MB4-094](tasks/MB4-094.md) |
| OPS-021 | [05-data-operations.md](audit/05-data-operations.md) | FR-006, FR-024 | [MB4-074](tasks/MB4-074.md), [MB4-095](tasks/MB4-095.md) |
| TARGET-001 | [06-target-prog.md](audit/06-target-prog.md) | FR-001, FR-025 | [MB4-001](tasks/MB4-001.md), [MB4-014](tasks/MB4-014.md) |
| TARGET-002 | [06-target-prog.md](audit/06-target-prog.md) | FR-001, FR-025 | [MB4-001](tasks/MB4-001.md), [MB4-014](tasks/MB4-014.md) |
| TARGET-003 | [06-target-prog.md](audit/06-target-prog.md) | FR-025, FR-027 | [MB4-013](tasks/MB4-013.md), [MB4-017](tasks/MB4-017.md), [MB4-018](tasks/MB4-018.md) |
| TARGET-004 | [06-target-prog.md](audit/06-target-prog.md) | FR-018, FR-025 | [MB4-019](tasks/MB4-019.md) |
| TARGET-005 | [06-target-prog.md](audit/06-target-prog.md) | FR-018, FR-025, FR-028 | [MB4-006](tasks/MB4-006.md), [MB4-008](tasks/MB4-008.md), [MB4-087](tasks/MB4-087.md) |
| TARGET-006 | [06-target-prog.md](audit/06-target-prog.md) | FR-006, FR-007, FR-010, FR-019, FR-020, FR-025, FR-026, FR-027 | [MB4-007](tasks/MB4-007.md), [MB4-053](tasks/MB4-053.md), [MB4-084](tasks/MB4-084.md) |
| TARGET-007 | [06-target-prog.md](audit/06-target-prog.md) | FR-003, FR-011, FR-014, FR-015, FR-016, FR-021, FR-025, FR-026 | [MB4-003](tasks/MB4-003.md), [MB4-004](tasks/MB4-004.md), [MB4-020](tasks/MB4-020.md), [MB4-030](tasks/MB4-030.md) |
| TARGET-008 | [06-target-prog.md](audit/06-target-prog.md) | FR-025, FR-026 | [MB4-009](tasks/MB4-009.md), [MB4-016](tasks/MB4-016.md) |
| TARGET-009 | [06-target-prog.md](audit/06-target-prog.md) | FR-004, FR-010, FR-025, FR-026 | [MB4-015](tasks/MB4-015.md), [MB4-102](tasks/MB4-102.md) |
| TARGET-010 | [06-target-prog.md](audit/06-target-prog.md) | FR-001, FR-026, FR-027, FR-028 | [MB4-012](tasks/MB4-012.md), [MB4-021](tasks/MB4-021.md), [MB4-098](tasks/MB4-098.md) |
| QA-001 | [07-acceptance.md](audit/07-acceptance.md) | FR-002, FR-015, FR-016, FR-021, FR-026, FR-028 | [MB4-026](tasks/MB4-026.md), [MB4-031](tasks/MB4-031.md), [MB4-096](tasks/MB4-096.md) |
| QA-002 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-011, FR-021, FR-028 | [MB4-027](tasks/MB4-027.md), [MB4-043](tasks/MB4-043.md) |
| QA-003 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-005, FR-011, FR-028 | [MB4-035](tasks/MB4-035.md), [MB4-043](tasks/MB4-043.md) |
| QA-004 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-005, FR-008, FR-011, FR-021, FR-028 | [MB4-036](tasks/MB4-036.md), [MB4-037](tasks/MB4-037.md), [MB4-043](tasks/MB4-043.md) |
| QA-005 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-005, FR-011, FR-028 | [MB4-034](tasks/MB4-034.md), [MB4-043](tasks/MB4-043.md) |
| QA-006 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-006, FR-011, FR-027, FR-028 | [MB4-040](tasks/MB4-040.md), [MB4-043](tasks/MB4-043.md) |
| QA-007 | [07-acceptance.md](audit/07-acceptance.md) | FR-004, FR-006, FR-007, FR-027, FR-028 | [MB4-048](tasks/MB4-048.md), [MB4-056](tasks/MB4-056.md) |
| QA-008 | [07-acceptance.md](audit/07-acceptance.md) | FR-004, FR-006, FR-027, FR-028 | [MB4-041](tasks/MB4-041.md), [MB4-047](tasks/MB4-047.md), [MB4-056](tasks/MB4-056.md) |
| QA-009 | [07-acceptance.md](audit/07-acceptance.md) | FR-004, FR-006, FR-007, FR-027, FR-028 | [MB4-048](tasks/MB4-048.md), [MB4-056](tasks/MB4-056.md) |
| QA-010 | [07-acceptance.md](audit/07-acceptance.md) | FR-004, FR-006, FR-007, FR-027, FR-028 | [MB4-048](tasks/MB4-048.md), [MB4-056](tasks/MB4-056.md) |
| QA-011 | [07-acceptance.md](audit/07-acceptance.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-058](tasks/MB4-058.md), [MB4-066](tasks/MB4-066.md) |
| QA-012 | [07-acceptance.md](audit/07-acceptance.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-060](tasks/MB4-060.md), [MB4-066](tasks/MB4-066.md) |
| QA-013 | [07-acceptance.md](audit/07-acceptance.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-061](tasks/MB4-061.md), [MB4-066](tasks/MB4-066.md) |
| QA-014 | [07-acceptance.md](audit/07-acceptance.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-061](tasks/MB4-061.md), [MB4-066](tasks/MB4-066.md) |
| QA-015 | [07-acceptance.md](audit/07-acceptance.md) | FR-004, FR-006, FR-009, FR-010, FR-026, FR-027, FR-028 | [MB4-056](tasks/MB4-056.md), [MB4-058](tasks/MB4-058.md), [MB4-059](tasks/MB4-059.md), [MB4-066](tasks/MB4-066.md) |
| QA-016 | [07-acceptance.md](audit/07-acceptance.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-059](tasks/MB4-059.md), [MB4-066](tasks/MB4-066.md) |
| QA-017 | [07-acceptance.md](audit/07-acceptance.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-061](tasks/MB4-061.md), [MB4-066](tasks/MB4-066.md) |
| QA-018 | [07-acceptance.md](audit/07-acceptance.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-061](tasks/MB4-061.md), [MB4-066](tasks/MB4-066.md) |
| QA-019 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-005, FR-006, FR-007, FR-028 | [MB4-039](tasks/MB4-039.md), [MB4-073](tasks/MB4-073.md), [MB4-080](tasks/MB4-080.md) |
| QA-020 | [07-acceptance.md](audit/07-acceptance.md) | FR-004, FR-006, FR-007, FR-027, FR-028 | [MB4-039](tasks/MB4-039.md), [MB4-056](tasks/MB4-056.md) |
| QA-021 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-002, FR-005, FR-006, FR-011, FR-014, FR-015, FR-028 | [MB4-068](tasks/MB4-068.md), [MB4-070](tasks/MB4-070.md), [MB4-074](tasks/MB4-074.md), [MB4-080](tasks/MB4-080.md) |
| QA-022 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-025, FR-028 | [MB4-067](tasks/MB4-067.md), [MB4-080](tasks/MB4-080.md) |
| QA-023 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-007, FR-021, FR-027, FR-028 | [MB4-053](tasks/MB4-053.md), [MB4-079](tasks/MB4-079.md), [MB4-080](tasks/MB4-080.md) |
| QA-024 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-004, FR-006, FR-009, FR-010, FR-022, FR-026, FR-028 | [MB4-046](tasks/MB4-046.md), [MB4-078](tasks/MB4-078.md), [MB4-080](tasks/MB4-080.md), [MB4-103](tasks/MB4-103.md) |
| QA-025 | [07-acceptance.md](audit/07-acceptance.md) | FR-004, FR-015, FR-021, FR-022, FR-026, FR-028 | [MB4-052](tasks/MB4-052.md), [MB4-096](tasks/MB4-096.md) |
| QA-026 | [07-acceptance.md](audit/07-acceptance.md) | FR-004, FR-006, FR-027, FR-028 | [MB4-045](tasks/MB4-045.md), [MB4-056](tasks/MB4-056.md) |
| QA-027 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-005, FR-011, FR-022, FR-028 | [MB4-042](tasks/MB4-042.md), [MB4-043](tasks/MB4-043.md) |
| QA-028 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-009, FR-028 | [MB4-062](tasks/MB4-062.md), [MB4-076](tasks/MB4-076.md), [MB4-080](tasks/MB4-080.md) |
| QA-029 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-004, FR-006, FR-009, FR-010, FR-028 | [MB4-044](tasks/MB4-044.md), [MB4-057](tasks/MB4-057.md) |
| QA-030 | [07-acceptance.md](audit/07-acceptance.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-063](tasks/MB4-063.md), [MB4-066](tasks/MB4-066.md), [MB4-077](tasks/MB4-077.md) |
| QA-031 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-004, FR-006, FR-009, FR-010, FR-013, FR-017, FR-018, FR-019, FR-020, FR-021, FR-026, FR-028 | [MB4-064](tasks/MB4-064.md), [MB4-066](tasks/MB4-066.md), [MB4-089](tasks/MB4-089.md), [MB4-103](tasks/MB4-103.md) |
| QA-032 | [07-acceptance.md](audit/07-acceptance.md) | FR-006, FR-009, FR-010, FR-026, FR-028 | [MB4-065](tasks/MB4-065.md), [MB4-066](tasks/MB4-066.md) |
| QA-033 | [07-acceptance.md](audit/07-acceptance.md) | FR-012, FR-013, FR-017, FR-018, FR-019, FR-020, FR-021, FR-026, FR-028 | [MB4-081](tasks/MB4-081.md), [MB4-083](tasks/MB4-083.md), [MB4-089](tasks/MB4-089.md) |
| QA-034 | [07-acceptance.md](audit/07-acceptance.md) | FR-013, FR-017, FR-018, FR-019, FR-020, FR-021, FR-026, FR-028 | [MB4-083](tasks/MB4-083.md), [MB4-089](tasks/MB4-089.md) |
| QA-035 | [07-acceptance.md](audit/07-acceptance.md) | FR-013, FR-017, FR-018, FR-019, FR-020, FR-021, FR-026, FR-028 | [MB4-083](tasks/MB4-083.md), [MB4-086](tasks/MB4-086.md), [MB4-089](tasks/MB4-089.md) |
| QA-036 | [07-acceptance.md](audit/07-acceptance.md) | FR-013, FR-017, FR-018, FR-019, FR-020, FR-021, FR-026, FR-028 | [MB4-084](tasks/MB4-084.md), [MB4-086](tasks/MB4-086.md), [MB4-089](tasks/MB4-089.md) |
| QA-037 | [07-acceptance.md](audit/07-acceptance.md) | FR-004, FR-006, FR-007, FR-027, FR-028 | [MB4-048](tasks/MB4-048.md), [MB4-051](tasks/MB4-051.md), [MB4-056](tasks/MB4-056.md) |
| QA-038 | [07-acceptance.md](audit/07-acceptance.md) | FR-004, FR-006, FR-026, FR-027, FR-028 | [MB4-046](tasks/MB4-046.md), [MB4-056](tasks/MB4-056.md) |
| QA-039 | [07-acceptance.md](audit/07-acceptance.md) | FR-004, FR-010, FR-015, FR-021, FR-022, FR-025, FR-026, FR-028 | [MB4-055](tasks/MB4-055.md), [MB4-096](tasks/MB4-096.md), [MB4-102](tasks/MB4-102.md) |
| QA-040 | [07-acceptance.md](audit/07-acceptance.md) | FR-023, FR-028 | [MB4-090](tasks/MB4-090.md), [MB4-092](tasks/MB4-092.md), [MB4-093](tasks/MB4-093.md) |
| QA-041 | [07-acceptance.md](audit/07-acceptance.md) | FR-013, FR-015, FR-016, FR-017, FR-018, FR-019, FR-020, FR-021, FR-026, FR-028 | [MB4-031](tasks/MB4-031.md), [MB4-089](tasks/MB4-089.md), [MB4-096](tasks/MB4-096.md) |
| QA-042 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-014, FR-015, FR-016, FR-021, FR-026, FR-028 | [MB4-024](tasks/MB4-024.md), [MB4-031](tasks/MB4-031.md), [MB4-069](tasks/MB4-069.md), [MB4-098](tasks/MB4-098.md) |
| QA-043 | [07-acceptance.md](audit/07-acceptance.md) | FR-013, FR-017, FR-018, FR-019, FR-020, FR-021, FR-026, FR-028 | [MB4-082](tasks/MB4-082.md), [MB4-085](tasks/MB4-085.md), [MB4-087](tasks/MB4-087.md), [MB4-089](tasks/MB4-089.md) |
| QA-044 | [07-acceptance.md](audit/07-acceptance.md) | FR-001, FR-011, FR-026, FR-028 | [MB4-021](tasks/MB4-021.md), [MB4-043](tasks/MB4-043.md), [MB4-098](tasks/MB4-098.md) |
| QA-045 | [07-acceptance.md](audit/07-acceptance.md) | FR-022, FR-023, FR-024, FR-027, FR-028 | [MB4-091](tasks/MB4-091.md), [MB4-094](tasks/MB4-094.md), [MB4-097](tasks/MB4-097.md), [MB4-099](tasks/MB4-099.md) |
