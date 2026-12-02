'use client';

import { useMutation, useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useInvalidateCategories } from '@/hooks/use-categories';
import type { BudgetSuggestions } from '@/types';

export function useBudgetSuggestions(monthId: string | null | undefined, spaceId: string | undefined, enabled: boolean) {
  return useQuery({
    queryKey: ['budget-suggestions', monthId, spaceId],
    queryFn: () => api.get<BudgetSuggestions>(`/months/${monthId}/budgets/suggestions?spaceId=${spaceId}`),
    enabled: enabled && !!monthId && !!spaceId,
    staleTime: 0,
    gcTime: 0,
  });
}

export function useApplyBudgetLimits(monthId: string | null | undefined) {
  const invalidate = useInvalidateCategories();
  return useMutation({
    mutationFn: (limits: { templateId: string; limit: number }[]) =>
      api.put<{ updated: number; monthUpdated: boolean }>(`/months/${monthId}/budgets/limits`, { limits }),
    onSuccess: () => invalidate(),
  });
}
