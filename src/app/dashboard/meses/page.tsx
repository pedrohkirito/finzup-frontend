'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { History, Info } from 'lucide-react';
import { api } from '@/lib/api';
import { cn, formatCurrency, formatMonthTitle } from '@/lib/utils';
import { useMonthStore } from '@/hooks/use-month';
import { useMonthsOverview, type OverviewMonth } from '@/hooks/use-months-overview';
import { AccumulatedChart, shortMonthLabel } from '@/components/meses/accumulated-chart';
import { MonthDetail } from '@/components/meses/month-detail';
import { MonthRow } from '@/components/meses/month-row';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { MAX_PLANNED_MONTHS_AHEAD, monthIndex } from '@/lib/year-month';
import type { FinancialMonth } from '@/types';

/** Quantos meses a lista mostra antes do "Mostrar até…". */
const LIST_PREVIEW = 7;

export default function MesesPage() {
  const { data, isPending, isError, refetch } = useMonthsOverview();
  const { setSelectedMonthId } = useMonthStore();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [horizon, setHorizon] = useState<6 | 12>(12);
  const [showAll, setShowAll] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [selected, setSelected] = useState<OverviewMonth | null>(null);
  const [planning, setPlanning] = useState(false);

  const open = (m: OverviewMonth) => {
    if (!m.monthId) return;
    setSelectedMonthId(m.monthId);
    router.push('/dashboard');
  };

  const plan = async (m: OverviewMonth) => {
    setPlanning(true);
    try {
      const created = await api.post<FinancialMonth>('/months', { year: m.year, month: m.month });
      await queryClient.invalidateQueries({ queryKey: ['months'] });
      setSelectedMonthId(created.id);
      router.push('/dashboard');
    } finally {
      setPlanning(false);
    }
  };

  if (isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-32" />
        <Skeleton className="h-72 w-full rounded-2xl" />
        <Skeleton className="h-96 w-full rounded-2xl" />
      </div>
    );
  }
  if (isError || !data) {
    return (
      <div className="space-y-3 text-sm text-slate-600 dark:text-slate-400">
        <p>Não foi possível carregar os meses.</p>
        <Button variant="outline" size="sm" onClick={() => refetch()}>Tentar novamente</Button>
      </div>
    );
  }

  const todayIdx = monthIndex(data.today.year, data.today.month);
  const ahead = data.months.filter((m) => m.accumulated !== null);
  const past = data.months.filter((m) => m.accumulated === null).reverse();
  const chartMonths = ahead.slice(0, horizon + 1);
  const last = chartMonths[chartMonths.length - 1];
  const listMonths = showAll ? ahead : ahead.slice(0, LIST_PREVIEW);
  const lastAhead = ahead[ahead.length - 1];
  const average = data.oneOffAverage;
  const canPlan = (m: OverviewMonth) => !m.monthId && monthIndex(m.year, m.month) - todayIdx <= MAX_PLANNED_MONTHS_AHEAD;

  return (
    <div className="mx-auto max-w-2xl space-y-4 md:space-y-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">Meses</h1>
        <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs dark:bg-white/[0.06]" role="group" aria-label="Período">
          {([6, 12] as const).map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setHorizon(n)}
              aria-pressed={horizon === n}
              className={cn(
                'min-h-8 rounded-md px-2.5 font-medium',
                horizon === n ? 'bg-white text-slate-900 shadow-sm dark:bg-white/10 dark:text-white' : 'text-slate-500 dark:text-slate-400',
              )}
            >
              {n} meses
            </button>
          ))}
        </div>
      </div>

      {last && (
        <Card>
          <CardContent className="p-4 sm:p-6">
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Em {formatMonthTitle(last.year, last.month).toLowerCase()} você deve ter juntado
            </p>
            <p
              className={cn(
                'mt-0.5 text-3xl font-bold tracking-tight tabular-nums sm:text-4xl',
                (last.accumulated ?? 0) < 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white',
              )}
            >
              {formatCurrency(last.accumulated ?? 0)}
            </p>
            <div className="mt-3">
              <AccumulatedChart months={chartMonths} />
            </div>
            <p className="mt-2 flex gap-1.5 text-xs leading-relaxed text-slate-500 dark:text-slate-400">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden />
              <span>
                {average.amount > 0
                  ? `Nos próximos meses já descontamos ${formatCurrency(average.amount)} por mês de gastos avulsos, a sua média ${
                      average.months.length === 1 ? 'do último mês' : `dos últimos ${average.months.length} meses`
                    }.`
                  : average.months.length === 0
                    ? 'Gastos avulsos ainda não entram na previsão: falta um mês anterior para calcular a média.'
                    : 'Você não teve gastos avulsos nos últimos meses, então a previsão não desconta nada além do que se repete.'}
              </span>
            </p>
          </CardContent>
        </Card>
      )}

      <Card className="overflow-hidden">
        <div className="flex items-center justify-between gap-3 px-4 pb-2 pt-4">
          <h2 className="text-sm font-semibold text-slate-800 dark:text-slate-100">Sobra mês a mês</h2>
          <span className="flex items-center gap-3 text-[11px] text-slate-500 dark:text-slate-400">
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full bg-brand-600 dark:bg-brand-400" aria-hidden />
              lançado
            </span>
            <span className="flex items-center gap-1">
              <span className="h-2 w-2 rounded-full border border-dashed border-brand-400" aria-hidden />
              previsão
            </span>
          </span>
        </div>
        <ul className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-white/[0.06] dark:border-white/[0.06]">
          {listMonths.map((m) => (
            <MonthRow key={`${m.year}-${m.month}`} month={m} today={data.today} onSelect={setSelected} />
          ))}
        </ul>
        {ahead.length > LIST_PREVIEW && lastAhead && (
          <button
            type="button"
            onClick={() => setShowAll((v) => !v)}
            className="min-h-11 w-full border-t border-slate-100 text-sm font-medium text-brand-700 hover:bg-slate-50 dark:border-white/[0.06] dark:text-brand-300 dark:hover:bg-white/[0.04]"
          >
            {showAll ? 'Mostrar menos' : `Mostrar até ${shortMonthLabel(lastAhead.year, lastAhead.month)}`}
          </button>
        )}
      </Card>

      {past.length > 0 && (
        <div className="space-y-3">
          <div className="flex justify-center">
            <Button variant="ghost" size="sm" onClick={() => setShowHistory((v) => !v)} aria-expanded={showHistory} className="text-slate-600 dark:text-slate-300">
              <History className="h-4 w-4" aria-hidden />
              {showHistory ? 'Esconder histórico' : 'Ver histórico'}
            </Button>
          </div>
          {showHistory && (
            <Card className="overflow-hidden">
              <h2 className="px-4 pb-2 pt-4 text-sm font-semibold text-slate-800 dark:text-slate-100">Meses anteriores</h2>
              <ul className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-white/[0.06] dark:border-white/[0.06]">
                {past.map((m) => (
                  <MonthRow key={`${m.year}-${m.month}`} month={m} today={data.today} onSelect={setSelected} />
                ))}
              </ul>
            </Card>
          )}
        </div>
      )}

      <MonthDetail
        month={selected}
        canPlan={!!selected && canPlan(selected)}
        planning={planning}
        onClose={() => setSelected(null)}
        onOpen={open}
        onPlan={plan}
      />
    </div>
  );
}
