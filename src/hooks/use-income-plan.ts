'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { IncomePlan, PlanIncome } from '@/types';

/** Começa com `budgets` para ser invalidada junto com os orçamentos quando um limite ou gasto muda. */
const incomePlanKey = (monthId: string | null | undefined, spaceId: string | undefined) =>
  ['budgets', 'income-plan', monthId, spaceId] as const;

export function useIncomePlan(monthId: string | null | undefined, spaceId: string | undefined) {
  return useQuery({
    queryKey: incomePlanKey(monthId, spaceId),
    queryFn: () => api.get<IncomePlan>(`/months/${monthId}/budgets/income-plan?spaceId=${spaceId}`),
    enabled: !!monthId && !!spaceId,
    staleTime: 0,
  });
}

export function useSaveIncomeSettings(spaceId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: { excludedCategoryIds: string[]; includeUncategorized: boolean }) =>
      api.put<unknown>('/budget-templates/income-settings', { spaceId, ...settings }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['budgets', 'income-plan'] }),
  });
}

const planIncomeKey = (monthId: string | null | undefined, spaceId: string | undefined) =>
  ['budgets', 'plan-income', monthId, spaceId] as const;

/** Receita da visão Orçamento: seleção própria, independente da comparação do mês. */
export function usePlanIncome(monthId: string | null | undefined, spaceId: string | undefined) {
  return useQuery({
    queryKey: planIncomeKey(monthId, spaceId),
    queryFn: () => api.get<PlanIncome>(`/months/${monthId}/budgets/plan-income?spaceId=${spaceId}`),
    enabled: !!monthId && !!spaceId,
    staleTime: 0,
  });
}

export function useSavePlanIncomeSettings(spaceId: string | undefined) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (settings: { excludedCategoryIds: string[]; includeUncategorized: boolean }) =>
      api.put<unknown>('/budget-templates/plan-income-settings', { spaceId, ...settings }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['budgets', 'plan-income'] }),
  });
}
