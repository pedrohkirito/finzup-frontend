'use client';

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { SPACE_STORAGE_KEY } from '@/lib/space-store';
import { ApiError } from '@/lib/api';

function shouldRetryQuery(failureCount: number, error: unknown) {
  if (error instanceof ApiError && (error.status === 401 || error.status === 402)) return false;
  return failureCount < 1;
}

export function QueryProvider({ children }: { children: React.ReactNode }) {
  const [client] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: { staleTime: 30_000, retry: shouldRetryQuery },
        },
      }),
  );

  // Espaço trocado em outra aba: limpa o cache para esta aba não mostrar dados do espaço anterior.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key !== SPACE_STORAGE_KEY) return;
      void client.resetQueries({ predicate: (q) => q.queryKey[0] !== 'auth' && q.queryKey[0] !== 'spaces' });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [client]);

  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
