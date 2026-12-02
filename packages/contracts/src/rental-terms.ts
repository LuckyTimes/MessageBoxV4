import { z } from 'zod';

const positiveMinutes = z.number().int().positive().max(Number.MAX_SAFE_INTEGER).multipleOf(15);
export const RentalTariff = z.strictObject({
  basePriceMinor: z.string().regex(/^[1-9]\d*$/),
  currency: z.literal('RUB'),
  baseDurationMinutes: positiveMinutes,
});
export type RentalTariff = z.infer<typeof RentalTariff>;

export const RentalTermsResponse = z
  .strictObject({
    tariff: RentalTariff.nullable(),
    minimumDurationMinutes: positiveMinutes.max(240).nullable(),
    maximumDurationMinutes: positiveMinutes.max(1440).nullable(),
    bookingHorizonDays: z.number().int().min(1).max(2147483647),
    defaultServicingMinutes: positiveMinutes.nullable(),
  })
  .refine(
    (value) =>
      value.maximumDurationMinutes === null ||
      value.maximumDurationMinutes >= (value.minimumDurationMinutes ?? 15),
    { path: ['maximumDurationMinutes'], message: 'Максимум не может быть меньше минимума' },
  );
export type RentalTermsResponse = z.infer<typeof RentalTermsResponse>;

export const UpdateRentalTermsRequest = RentalTermsResponse;
export type UpdateRentalTermsRequest = z.infer<typeof UpdateRentalTermsRequest>;

export const RentalTermsErrorCode = z.enum([
  'INVALID_TARIFF',
  'INVALID_DURATION',
  'INVALID_HORIZON',
  'INVALID_SERVICING',
  'TERMS_NOT_CONFIGURED',
  'DURATION_OUT_OF_RANGE',
  'START_IN_PAST',
  'OUTSIDE_HORIZON',
  'INVALID_INTERVAL',
]);
export type RentalTermsErrorCode = z.infer<typeof RentalTermsErrorCode>;
