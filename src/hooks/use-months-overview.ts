'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';

export type OverviewStatus = 'closed' | 'open' | 'planned' | 'forecast';

/** Parcelamento ou financiamento cuja última parcela cai no mês. */
export type OverviewEnding = { name: string; /** Valor da parcela, que deixa de sair nos meses seguintes. */ amount: number };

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
  endings: OverviewEnding[];
  /** Estimativa de gastos avulsos já somada às saídas (previstos e planejados). */
  oneOffEstimate: number;
};

export type MonthsOverview = {
  today: { year: number; month: number };
  /** Média mensal dos gastos avulsos e os meses usados nela (até 3, antes do mês de hoje). */
  oneOffAverage: { amount: number; months: Array<{ year: number; month: number }> };
  months: OverviewMonth[];
};

/** Visão geral: 6 meses antes até 12 depois do mês de hoje (padrão do backend). */
export function useMonthsOverview() {
  return useQuery({
    queryKey: ['months', 'overview'],
    queryFn: () => api.get<MonthsOverview>('/months/overview'),
  });
}
