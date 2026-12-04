'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { OnboardingState, OnboardingStepId } from '@/types';

export const ONBOARDING_QUERY_KEY = ['onboarding'] as const;

/** Checklist de primeiros passos da conta. Sempre recarrega ao voltar ao painel para refletir o que foi cadastrado. */
export function useOnboarding() {
  return useQuery({
    queryKey: ONBOARDING_QUERY_KEY,
    queryFn: () => api.get<OnboardingState>('/users/me/onboarding'),
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

export function useOnboardingActions() {
  const queryClient = useQueryClient();
  const store = (data: OnboardingState) => queryClient.setQueryData(ONBOARDING_QUERY_KEY, data);

  const visit = useMutation({
    mutationFn: (step: OnboardingStepId) => api.post<OnboardingState>('/users/me/onboarding/visit', { step }),
    onSuccess: store,
  });
  const complete = useMutation({
    mutationFn: () => api.post<OnboardingState>('/users/me/onboarding/complete'),
    onSuccess: store,
  });
  const dismiss = useMutation({
    mutationFn: () => api.post<OnboardingState>('/users/me/onboarding/dismiss'),
    onMutate: () => {
      queryClient.setQueryData<OnboardingState>(ONBOARDING_QUERY_KEY, (prev) =>
        prev ? { ...prev, status: 'dismissed' } : prev,
      );
    },
    onSuccess: store,
    onError: () => void queryClient.invalidateQueries({ queryKey: ONBOARDING_QUERY_KEY }),
  });
  const reset = useMutation({
    mutationFn: () => api.post<OnboardingState>('/users/me/onboarding/reset'),
    onSuccess: store,
  });

  return { visit, complete, dismiss, reset };
}
