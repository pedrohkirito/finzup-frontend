import type { QueryClient, QueryKey } from '@tanstack/react-query';

export function optimisticId() {
  return `opt-${crypto.randomUUID()}`;
}

/** Atualiza listas em cache em segundo plano, sem travar a UI. */
export function invalidateQueriesLater(queryClient: QueryClient, keys: QueryKey[]) {
  for (const queryKey of keys) {
    void queryClient.invalidateQueries({ queryKey });
  }
}

/** Aplica mudança no cache, chama a API e restaura em caso de erro. */
export async function runOptimisticQuery<T>(
  queryClient: QueryClient,
  queryKey: QueryKey,
  apply: (prev: T | undefined) => T | undefined,
  request: () => Promise<void>,
) {
  const prev = queryClient.getQueryData<T>(queryKey);
  queryClient.setQueryData(queryKey, apply(prev));
  try {
    await request();
  } catch (error) {
    queryClient.setQueryData(queryKey, prev);
    throw error;
  }
}

export function patchQueriesData<T>(
  queryClient: QueryClient,
  queryKeyPrefix: readonly unknown[],
  apply: (prev: T) => T | undefined,
) {
  const snapshots: [QueryKey, T | undefined][] = [];
  for (const [key, data] of queryClient.getQueriesData<T>({ queryKey: queryKeyPrefix })) {
    if (data === undefined) continue;
    snapshots.push([key, data]);
    queryClient.setQueryData(key, apply(data));
  }
  return snapshots;
}

export function restoreQueriesData<T>(queryClient: QueryClient, snapshots: [QueryKey, T | undefined][]) {
  for (const [key, data] of snapshots) queryClient.setQueryData(key, data);
}