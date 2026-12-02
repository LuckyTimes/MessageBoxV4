import { z } from 'zod';

export const GeographyPoint = z.strictObject({
  longitude: z.number().min(-180).max(180),
  latitude: z.number().min(-90).max(90),
});
export type GeographyPoint = z.infer<typeof GeographyPoint>;
export const GeographyCity = z.strictObject({
  providerPlaceId: z.string().min(1).max(4096),
  name: z.string().trim().min(1).max(256),
  region: z.string().trim().min(1).max(256),
  countryCode: z.literal('ru'),
  timezone: z.string().min(1).max(128),
});
export type GeographyCity = z.infer<typeof GeographyCity>;
export const GeographyAddress = z.strictObject({
  providerPlaceId: z.string().min(1).max(4096),
  formatted: z.string().trim().min(1).max(2048),
  originalPoint: GeographyPoint,
});
export type GeographyAddress = z.infer<typeof GeographyAddress>;
const selectionToken = z.string().min(1).max(16384);
const query = z.string().trim().min(3).max(200);
export const ResolveCityRequest = z.strictObject({ cityId: GeographyCity.shape.providerPlaceId });
export type ResolveCityRequest = z.infer<typeof ResolveCityRequest>;
export const SearchCitiesRequest = z.strictObject({ query });
export type SearchCitiesRequest = z.infer<typeof SearchCitiesRequest>;
export const SearchAddressesRequest = z.strictObject({ query, cityToken: selectionToken });
export type SearchAddressesRequest = z.infer<typeof SearchAddressesRequest>;
export const VerifyGeographyRequest = z.strictObject({
  selectionToken,
  point: GeographyPoint.optional(),
});
export type VerifyGeographyRequest = z.infer<typeof VerifyGeographyRequest>;
export const CitySelection = z.strictObject({ city: GeographyCity, selectionToken });
export type CitySelection = z.infer<typeof CitySelection>;
export const AddressSelection = z.strictObject({
  city: GeographyCity,
  address: GeographyAddress,
  selectionToken,
});
export type AddressSelection = z.infer<typeof AddressSelection>;
export const CityListResponse = z.strictObject({ items: z.array(CitySelection).max(5) });
export type CityListResponse = z.infer<typeof CityListResponse>;
export const AddressListResponse = z.strictObject({ items: z.array(AddressSelection).max(5) });
export type AddressListResponse = z.infer<typeof AddressListResponse>;
export const VerifiedGeographyResponse = z.discriminatedUnion('kind', [
  z.strictObject({ kind: z.literal('city'), city: GeographyCity }),
  z.strictObject({
    kind: z.literal('address'),
    city: GeographyCity,
    address: GeographyAddress,
    point: GeographyPoint,
  }),
]);
export type VerifiedGeographyResponse = z.infer<typeof VerifiedGeographyResponse>;
