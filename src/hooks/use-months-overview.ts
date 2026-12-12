'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export type OverviewStatus = 'closed' | 'open' | 'planned' | 'forecast';

export type OverviewMonth = {
  year: number;
  month: number;
  /** null nos meses previstos (ainda não existem). */
  monthId: string | null;
  status: OverviewStatus;
  inflow: number;
  outflow: number;
  net: number;
  /** Sobra acumulada a partir do mês de hoje; null nos meses anteriores. */
  accumulated: number | null;
  /** Parcelamentos e financiamentos que terminam no mês. */
  endings: string[];
};

export type MonthsOverview = { today: { year: number; month: number }; months: OverviewMonth[] };

/** Visão geral: 6 meses antes até 12 depois do mês de hoje (padrão do backend). */
export function useMonthsOverview() {
  return useQuery({
    queryKey: ['months', 'overview'],
    queryFn: () => api.get<MonthsOverview>('/months/overview'),
  });
}
