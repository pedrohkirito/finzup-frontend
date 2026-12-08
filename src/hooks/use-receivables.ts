'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useScopeFilter } from '@/hooks/use-finance-scope';
import { useSpaceSelection } from '@/hooks/use-spaces';
import type { ReceivablesData } from '@/types';

export const RECEIVABLES_KEY = ['receivables'] as const;
/** Chaves que mudam quando um recebimento entra ou sai (saldo das contas e fluxo de caixa). */
const AFTER_RECEIPT_KEYS = [['bank-accounts'], ['cash-flow'], ['months']] as const;

export function useReceivables() {
  const [scope] = useScopeFilter();
  const [space] = useSpaceSelection();
  return useQuery({
    queryKey: [...RECEIVABLES_KEY, 'list', space, scope],
    queryFn: () => api.get<ReceivablesData>(`/receivables?scope=${scope}`),
    staleTime: 30_000,
  });
}

/** Pessoas já cobradas, para o autocomplete. */
export function useReceivablePeople(enabled = true) {
  return useQuery({
    queryKey: [...RECEIVABLES_KEY, 'people'],
    queryFn: () => api.get<string[]>('/receivables/people'),
    staleTime: 60_000,
    enabled,
  });
}

export function useReceive() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: { id: string; amount: number; receivedAt?: string; bankAccountId?: string | null }) => {
      const { id, ...body } = input;
      return api.post<ReceivablesData>(`/receivables/${id}/payments`, body);
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: RECEIVABLES_KEY });
      for (const key of AFTER_RECEIPT_KEYS) void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}

export function useUndoReceipt() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (paymentId: string) => api.delete<ReceivablesData>(`/receivables/payments/${paymentId}`),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: RECEIVABLES_KEY });
      for (const key of AFTER_RECEIPT_KEYS) void queryClient.invalidateQueries({ queryKey: key });
    },
  });
}
