import { HealthResponse } from '@app/contracts';
import { type UseQueryResult, useQuery } from '@tanstack/react-query';

import { http, queryKeys } from '#shared/api';

export function useApiHealth(): UseQueryResult<HealthResponse> {
  return useQuery({
    queryKey: queryKeys.health,
    queryFn: () => http.get('/health', HealthResponse),
  });
}
