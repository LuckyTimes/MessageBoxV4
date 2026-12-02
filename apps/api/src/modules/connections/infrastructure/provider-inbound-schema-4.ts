// Frozen native c514894 transport values; Error.details is deliberately discarded.
import { z } from 'zod';
export const callHistoryEventSchema = z
  .strictObject({
    call_id: z.uuid().refine((value) => value.isWellFormed() && !value.includes('\0')),
    generation: z.uuid().refine((value) => value.isWellFormed() && !value.includes('\0')),
    revision: z.int().min(1).max(2147483647),
    external_conversation_id: z
      .string()
      .regex(new RegExp('^[1-9][0-9]{0,18}$', 'u'))
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    direction: z.enum(['inbound', 'outbound']),
    state: z.enum(['prepared', 'ringing', 'connecting', 'active', 'ended', 'failed']),
    created_at: z.iso
      .datetime({ offset: true })
      .max(40)
      .refine((value) => value.isWellFormed() && !value.includes('\0')),
    started_at: z.union([
      z.iso
        .datetime({ offset: true })
        .max(40)
        .refine((value) => value.isWellFormed() && !value.includes('\0')),
      z.null(),
    ]),
    active_at: z.union([
      z.iso
        .datetime({ offset: true })
        .max(40)
        .refine((value) => value.isWellFormed() && !value.includes('\0')),
      z.null(),
    ]),
    ended_at: z.union([
      z.iso
        .datetime({ offset: true })
        .max(40)
        .refine((value) => value.isWellFormed() && !value.includes('\0')),
      z.null(),
    ]),
    duration_ms: z.union([z.int().min(0).max(2147483647), z.null()]),
    outcome: z.union([
      z.enum([
        'completed',
        'local_ended',
        'rejected',
        'error',
        'unknown',
        'preparation_only',
        'interrupted',
      ]),
      z.null(),
    ]),
    evidence: z.enum([
      'none',
      'confirmed_active',
      'local_hangup',
      'local_reject',
      'provider_error',
      'ambiguous_end',
      'never_started',
      'process_restart',
    ]),
  })
  .refine((value) => {
    const terminal = value.state === 'ended' || value.state === 'failed';
    return (
      (terminal
        ? value.ended_at !== null && value.outcome !== null
        : value.ended_at === null && value.duration_ms === null && value.outcome === null) &&
      (value.active_at !== null || value.duration_ms === null)
    );
  })
  .readonly();
