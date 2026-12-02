import type { ObligationRow } from './provider-capabilities.matrix.js';
import type { Provider } from '../domain/provider-contract.js';
import { applicationControlObligations } from './provider-capabilities.application-control.js';

export interface ApplicationObligation {
  readonly provider: Provider;
  readonly row: ObligationRow;
}
// Read/list/hints remain separate from acquisition and bound control.
const applicationReadObligations = [
  {
    provider: 'telegram',
    row: [
      'CAP-164',
      ['application.local_visible_read'],
      'not_applicable',
      ['direct', 'group', 'channel'],
      true,
      ['S21'],
      'R',
      'application_policy',
    ],
  },
  {
    provider: 'whatsapp',
    row: [
      'CAP-165',
      ['application.local_visible_read'],
      'not_applicable',
      ['direct', 'group', 'channel'],
      true,
      ['S21'],
      'R',
      'application_policy',
    ],
  },
  {
    provider: 'max',
    row: [
      'CAP-166',
      ['application.local_visible_read'],
      'not_applicable',
      ['direct', 'group', 'channel'],
      true,
      ['S21'],
      'R',
      'application_policy',
    ],
  },
  {
    provider: 'telegram',
    row: [
      'CAP-167',
      ['application.call_list'],
      'not_applicable',
      ['direct'],
      true,
      ['S23'],
      'C-LIST',
      'application_policy',
    ],
  },
  {
    provider: 'whatsapp',
    row: [
      'CAP-168',
      ['application.call_list'],
      'not_applicable',
      ['direct'],
      true,
      ['S23'],
      'C-LIST',
      'application_policy',
    ],
  },
  {
    provider: 'max',
    row: [
      'CAP-169',
      ['application.call_list'],
      'not_applicable',
      ['direct'],
      true,
      ['S23'],
      'C-LIST',
      'application_policy',
    ],
  },
  {
    provider: 'telegram',
    row: [
      'CAP-170',
      ['application.call_hints'],
      'not_applicable',
      ['direct'],
      true,
      ['S23'],
      'C-HINT',
      'application_policy',
    ],
  },
  {
    provider: 'whatsapp',
    row: [
      'CAP-171',
      ['application.call_hints'],
      'not_applicable',
      ['direct'],
      true,
      ['S23'],
      'C-HINT',
      'application_policy',
    ],
  },
  {
    provider: 'max',
    row: [
      'CAP-172',
      ['application.call_hints'],
      'not_applicable',
      ['direct'],
      true,
      ['S23'],
      'C-HINT',
      'application_policy',
    ],
  },
] as const satisfies readonly ApplicationObligation[];

export const applicationObligations: readonly ApplicationObligation[] = [
  ...applicationReadObligations,
  ...applicationControlObligations,
].sort((left, right) => (left.row[0] < right.row[0] ? -1 : left.row[0] > right.row[0] ? 1 : 0));
