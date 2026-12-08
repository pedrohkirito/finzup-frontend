'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useMonthStore } from '@/hooks/use-month';
import { scopeQuery } from '@/hooks/use-finance-scope';
import { useSpaceSelection } from '@/hooks/use-spaces';
import type { MonthReport, MonthSummary, ScopeFilter } from '@/types';

export function useMonthSummary(monthId?: string | null, scope: ScopeFilter = 'all') {
  const { selectedMonthId } = useMonthStore();
  const id = monthId ?? selectedMonthId;
  const [space] = useSpaceSelection();

  // O espaço entra na chave e não há placeholder: trocar de espaço nunca mostra, nem por um instante, os números do outro.
  return useQuery({
    queryKey: ['months', id, 'summary', space, scope],
    queryFn: () => api.get<MonthSummary>(`/months/${id}/summary${scopeQuery(scope)}`),
    enabled: !!id,
  });
}

export function useMonthReport(monthId?: string | null, scope: ScopeFilter = 'all') {
  const { selectedMonthId } = useMonthStore();
  const id = monthId ?? selectedMonthId;
  const [space] = useSpaceSelection();

  return useQuery({
    queryKey: ['months', id, 'reports', space, scope],
    queryFn: () => api.get<MonthReport>(`/months/${id}/reports${scopeQuery(scope)}`),
    enabled: !!id,
  });
}
