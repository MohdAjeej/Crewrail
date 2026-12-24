import { QueryClient, MutationCache, QueryCache } from '@tanstack/react-query';
import { toast } from 'sonner';
import { ApiError } from './errors';

export const queryClient = new QueryClient({
  queryCache: new QueryCache(),
  mutationCache: new MutationCache({
    onError: (error, _v, _c, mutation) => {
      if (mutation.options.meta?.silent) return;
      const e = error instanceof ApiError ? error : null;
      if (e?.kind === 'unauthorized') return;
      toast.error(e?.message ?? 'Action failed', { description: e?.requestId ? `Reference: ${e.requestId}` : undefined });
    },
  }),
  defaultOptions: {
    queries: {
      staleTime: 30_000,
      gcTime: 5 * 60_000,
      refetchOnWindowFocus: true,
      retry: (count, error) => (error instanceof ApiError ? error.retryable && count < 2 : count < 2),
    },
    mutations: { retry: false },
  },
});

declare module '@tanstack/react-query' {
  interface Register {
    mutationMeta: { silent?: boolean };
  }
}
