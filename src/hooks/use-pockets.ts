'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useScopeFilter } from '@/hooks/use-finance-scope';
import { useSpaceSelection } from '@/hooks/use-spaces';
import type { Pocket, PocketDetail, PocketsData } from '@/types';

export const POCKETS_KEY = ['pockets'] as const;
/** Guardar e retirar não mudam o saldo das contas, mas mudam o resumo (guardado x livre). */
const AFTER_MOVE_KEYS = [['summary'], ['months']] as const;

export function usePockets(options: { enabled?: boolean } = {}) {
  const [scope] = useScopeFilter();
  const [space] = useSpaceSelection();
  return useQuery({
    queryKey: [...POCKETS_KEY, 'list', space, scope],
    queryFn: () => api.get<PocketsData>(`/pockets?scope=${scope}`),
    staleTime: 30_000,
    enabled: options.enabled ?? true,
  });
}

export function usePocketDetail(id: string | null) {
  return useQuery({
    queryKey: [...POCKETS_KEY, 'detail', id],
    queryFn: () => api.get<PocketDetail>(`/pockets/${id}`),
    enabled: !!id,
  });
}

export type PocketInput = {
  name: string;
  color?: string | null;
  icon?: string | null;
  goalAmount?: number | null;
  goalDate?: string | null;
};

function useRefresh() {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: POCKETS_KEY });
    for (const key of AFTER_MOVE_KEYS) void queryClient.invalidateQueries({ queryKey: key });
  };
}

export function useCreatePocket() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (input: PocketInput) => api.post<Pocket>('/pockets', input), onSuccess: refresh });
}

export function useUpdatePocket() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, ...input }: PocketInput & { id: string }) => api.patch<Pocket>(`/pockets/${id}`, input),
    onSuccess: refresh,
  });
}

export function useDeletePocket() {
  const refresh = useRefresh();
  return useMutation({ mutationFn: (id: string) => api.delete(`/pockets/${id}`), onSuccess: refresh });
}

export function useMovePocket() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string; kind: 'deposit' | 'withdraw'; amount: number; date?: string; note?: string; bankAccountId?: string | null }) =>
      api.post<PocketDetail>(`/pockets/${id}/movements`, body),
    onSuccess: refresh,
  });
}

export function useUndoPocketMovement() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (movementId: string) => api.delete<PocketDetail>(`/pockets/movements/${movementId}`),
    onSuccess: refresh,
  });
}
