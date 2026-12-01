'use client';

import { useQueryClient, type QueryKey } from '@tanstack/react-query';
import { invalidateQueriesLater, optimisticId, runOptimisticQuery } from '@/lib/optimistic-cache';

export const MONTH_ENTRY_RELATED_KEYS: QueryKey[] = [
  ['months'],
  ['summary'],
  ['cash-flow'],
  ['reports'],
  ['bank-accounts'],
  ['baby-steps'],
  ['owner-dashboard'],
  ['settlement'],
];

/** CRUD otimista em listas do React Query (receitas, doações, aportes, etc.). */
export function useOptimisticList<T extends { id: string }>(
  queryKey: QueryKey,
  relatedKeys: QueryKey[] = MONTH_ENTRY_RELATED_KEYS,
) {
  const qc = useQueryClient();

  const touch = () => invalidateQueriesLater(qc, [queryKey, ...relatedKeys]);

  return {
    patch: (id: string, patch: Partial<T>, request: () => Promise<T | void>) =>
      runOptimisticQuery<T[]>(
        qc,
        queryKey,
        (prev) => prev?.map((item) => (item.id === id ? { ...item, ...patch } : item)),
        async () => {
          const result = await request();
          if (result) qc.setQueryData<T[]>(queryKey, (prev) => prev?.map((item) => (item.id === id ? result : item)));
          touch();
        },
      ),
    remove: (id: string, request: () => Promise<unknown>) =>
      runOptimisticQuery<T[]>(
        qc,
        queryKey,
        (prev) => prev?.filter((item) => item.id !== id),
        async () => {
          await request();
          touch();
        },
      ),
    add: async (draft: T, request: () => Promise<T>) => {
      let created!: T;
      await runOptimisticQuery<T[]>(
        qc,
        queryKey,
        (prev) => [...(prev ?? []), draft],
        async () => {
          created = await request();
          qc.setQueryData<T[]>(queryKey, (prev) => (prev ?? []).map((item) => (item.id === draft.id ? created : item)));
          touch();
        },
      );
      return created;
    },
    tempId: optimisticId,
  };
}