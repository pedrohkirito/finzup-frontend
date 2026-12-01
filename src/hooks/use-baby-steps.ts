'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { BABY_STEPS_ENABLED } from '@/lib/feature-flags';
import { applyMethodConfigOptimistic } from '@/lib/method-config-optimistic';
import { invalidateQueriesLater } from '@/lib/optimistic-cache';
import type { BabyStepSettingsInput, BabyStepState, MethodConfigInput } from '@/types';

export function useBabySteps() {
  return useQuery({
    queryKey: ['baby-steps'],
    queryFn: () => api.get<BabyStepState>('/baby-steps'),
    enabled: BABY_STEPS_ENABLED,
    staleTime: 30_000,
  });
}

export function useUpdateBabyStepSettings() {
  const queryClient = useQueryClient();
  const key = ['baby-steps'] as const;

  return useMutation({
    mutationFn: (input: BabyStepSettingsInput) =>
      api.patch<BabyStepState>('/baby-steps/settings', input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: key });
      const prev = queryClient.getQueryData<BabyStepState>(key);
      if (prev) {
        queryClient.setQueryData<BabyStepState>(key, {
          ...prev,
          metrics: {
            ...prev.metrics,
            ...(input.emergencyFundTarget !== undefined ? { emergencyFundTarget: input.emergencyFundTarget ?? 0 } : {}),
            ...(input.emergencyFundBalance !== undefined ? { emergencyFundBalance: input.emergencyFundBalance } : {}),
            ...(input.houseDownPaymentTarget !== undefined ? { houseDownPaymentTarget: input.houseDownPaymentTarget } : {}),
            ...(input.houseDownPaymentSaved !== undefined ? { houseDownPaymentSaved: input.houseDownPaymentSaved } : {}),
          },
        });
      }
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(key, ctx.prev);
    },
    onSuccess: (data) => {
      queryClient.setQueryData(key, data);
      invalidateQueriesLater(queryClient, [['ai', 'suggestions']]);
    },
  });
}

/** Liga/desliga etapas e princípios do Método e ajusta parâmetros; a resposta já vem recalculada. */
export function useUpdateMethodConfig() {
  const queryClient = useQueryClient();
  const key = ['baby-steps'] as const;
  return useMutation({
    mutationFn: (input: MethodConfigInput) => api.put<BabyStepState>('/baby-steps/config', input),
    onMutate: async (input) => {
      await queryClient.cancelQueries({ queryKey: key });
      const prev = queryClient.getQueryData<BabyStepState>(key);
      if (prev) queryClient.setQueryData(key, applyMethodConfigOptimistic(prev, input));
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(key, ctx.prev);
    },
    onSuccess: (data) => {
      queryClient.setQueryData(key, data);
      invalidateQueriesLater(queryClient, [['ai', 'suggestions'], ['owner-dashboard']]);
    },
  });
}
