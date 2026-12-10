import { QueryClient } from '@tanstack/react-query';

/** Static, content-hashed data never goes stale within a session. */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: { staleTime: Infinity, gcTime: Infinity, retry: 2, refetchOnWindowFocus: false },
    },
  });
}
