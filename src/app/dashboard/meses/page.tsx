'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useQueryClient } from '@tanstack/react-query';
import { BarChart3, ChevronRight, Info, List } from 'lucide-react';
import { api } from '@/lib/api';
import { cn, formatCurrency, formatMonthTitle } from '@/lib/utils';
import { useMonthStore } from '@/hooks/use-month';
import { useMonthsOverview, type OverviewMonth, type OverviewStatus } from '@/hooks/use-months-overview';
import { AccumulatedChart, shortMonthLabel } from '@/components/meses/accumulated-chart';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { MAX_PLANNED_MONTHS_AHEAD, monthIndex } from '@/lib/year-month';
import type { FinancialMonth } from '@/types';

const STATUS: Record<OverviewStatus, { label: string; className: string }> = {
  closed: { label: 'Fechado', className: 'bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300' },
  open: { label: 'Aberto', className: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300' },
  planned: { label: 'Planejado', className: 'bg-cyan-50 text-cyan-700 dark:bg-cyan-400/10 dark:text-cyan-300' },
  forecast: { label: 'Previsto', className: 'border border-dashed border-cyan-400/70 text-cyan-700 dark:text-cyan-300' },
};

function money(value: number, tone?: 'net') {
  return (
    <span className={cn('tabular-nums', tone === 'net' && (value < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400'))}>
      {formatCurrency(value)}
    </span>
  );
}

export default function MesesPage() {
  const { data, isPending, isError, refetch } = useMonthsOverview();
  const { setSelectedMonthId } = useMonthStore();
  const router = useRouter();
  const queryClient = useQueryClient();
  const [horizon, setHorizon] = useState<6 | 12>(6);
  const [planning, setPlanning] = useState<string | null>(null);

  const open = (m: OverviewMonth) => {
    if (!m.monthId) return;
    setSelectedMonthId(m.monthId);
    router.push('/dashboard');
  };

  const plan = async (m: OverviewMonth) => {
    const key = `${m.year}-${m.month}`;
    setPlanning(key);
    try {
      const created = await api.post<FinancialMonth>('/months', { year: m.year, month: m.month });
      await queryClient.invalidateQueries({ queryKey: ['months'] });
      setSelectedMonthId(created.id);
      router.push('/dashboard');
    } finally {
      setPlanning(null);
    }
  };

  if (isPending) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-40" />
        <Skeleton className="h-80 w-full rounded-2xl" />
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
  const chartMonths = ahead.slice(0, horizon + 1);
  const last = chartMonths[chartMonths.length - 1];
  const hasForecast = chartMonths.some((m) => m.status === 'forecast');
  const rows = [...data.months].reverse();

  return (
    <div className="space-y-6 md:space-y-8">
      <PageHeader
        title="Meses"
        description="Todos os meses num lugar só: os que já passaram, os planejados e a previsão pelos recorrentes e parcelas."
      />

      <Card className="overflow-hidden">
        <CardContent className="space-y-4 p-4 sm:p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
                <BarChart3 className="h-4 w-4 text-slate-400" aria-hidden />
                Sobra acumulada
              </h2>
              <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
                Quanto sobra somando os meses, de {formatMonthTitle(data.today.year, data.today.month).toLowerCase()} até{' '}
                {last ? shortMonthLabel(last.year, last.month) : '—'}. Não conta o que já está nas suas contas.
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-3">
              <div className="hidden items-center gap-3 text-xs text-slate-500 lg:flex dark:text-slate-400">
                <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-gradient-to-t from-emerald-500 to-cyan-500" />Mês atual</span>
                <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-cyan-500/35" />Planejado</span>
                <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm border border-dashed border-cyan-500" />Previsto</span>
              </div>
              <div className="flex rounded-lg bg-slate-100 p-0.5 text-xs dark:bg-white/[0.06]" role="group" aria-label="Período do gráfico">
                {([6, 12] as const).map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setHorizon(n)}
                    aria-pressed={horizon === n}
                    className={cn(
                      'rounded-md px-2.5 py-1.5 font-medium',
                      horizon === n ? 'bg-white text-slate-900 shadow-sm dark:bg-white/10 dark:text-white' : 'text-slate-500 dark:text-slate-400',
                    )}
                  >
                    {n} meses
                  </button>
                ))}
              </div>
            </div>
          </div>

          {chartMonths.length ? <AccumulatedChart months={chartMonths} onOpen={open} /> : null}

          {last && (
            <p className="flex gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm text-slate-600 dark:bg-white/[0.04] dark:text-slate-300">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-400" aria-hidden />
              <span>
                Em {formatMonthTitle(last.year, last.month).toLowerCase()} a sobra acumulada deve chegar a{' '}
                <strong className="text-slate-900 dark:text-white">{formatCurrency(last.accumulated ?? 0)}</strong>.
                {hasForecast && ' Nos meses previstos entram só recorrentes, contas fixas, assinaturas e parcelas; gastos avulsos não.'}
                {' '}O cartão entra no mês da compra ou da fatura, como estiver no cadastro de cada cartão.
              </span>
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-4 sm:p-6">
          <h2 className="flex items-center gap-2 text-base font-semibold text-slate-900 dark:text-white">
            <List className="h-4 w-4 text-slate-400" aria-hidden />
            Mês a mês
          </h2>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Clique num mês para abri-lo.</p>

          <div className="mt-4 hidden grid-cols-[1.4fr_repeat(4,1fr)_1.5rem] gap-3 px-3 text-xs font-medium text-slate-400 md:grid">
            <span>Mês</span>
            <span className="text-right">Entradas</span>
            <span className="text-right">Saídas</span>
            <span className="text-right">Sobra</span>
            <span className="text-right">Acumulado</span>
            <span />
          </div>
          <ul className="mt-2 divide-y divide-slate-100 dark:divide-white/[0.06]">
            {rows.map((m) => {
              const key = `${m.year}-${m.month}`;
              const status = STATUS[m.status];
              const isToday = monthIndex(m.year, m.month) === todayIdx;
              const canPlan = m.status === 'forecast' && monthIndex(m.year, m.month) - todayIdx <= MAX_PLANNED_MONTHS_AHEAD;
              const content = (
                <>
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <span className={cn('font-medium text-slate-900 dark:text-white', isToday && 'text-brand-700 dark:text-brand-300')}>
                      {formatMonthTitle(m.year, m.month)}
                    </span>
                    <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-medium', status.className)}>{status.label}</span>
                    {m.endings.length > 0 && (
                      <span className="truncate text-[11px] text-emerald-700 dark:text-emerald-300">fim: {m.endings.join(', ')}</span>
                    )}
                  </div>
                  <div className="grid grid-cols-2 gap-x-4 gap-y-1 text-sm md:contents">
                    <span className="flex justify-between md:block md:text-right"><span className="text-slate-400 md:hidden">Entradas</span>{money(m.inflow)}</span>
                    <span className="flex justify-between md:block md:text-right"><span className="text-slate-400 md:hidden">Saídas</span>{money(m.outflow)}</span>
                    <span className="flex justify-between md:block md:text-right"><span className="text-slate-400 md:hidden">Sobra</span>{money(m.net, 'net')}</span>
                    <span className="flex justify-between md:block md:text-right">
                      <span className="text-slate-400 md:hidden">Acumulado</span>
                      {m.accumulated === null ? <span className="text-slate-300 dark:text-slate-600">—</span> : money(m.accumulated)}
                    </span>
                  </div>
                </>
              );
              return (
                <li key={key}>
                  {m.monthId ? (
                    <button
                      type="button"
                      onClick={() => open(m)}
                      className="grid w-full gap-2 rounded-lg px-3 py-3 text-left hover:bg-slate-50 md:grid-cols-[1.4fr_repeat(4,1fr)_1.5rem] md:items-center md:gap-3 dark:hover:bg-white/[0.04]"
                    >
                      {content}
                      <ChevronRight className="hidden h-4 w-4 text-slate-300 md:block" aria-hidden />
                    </button>
                  ) : (
                    <div className="grid gap-2 px-3 py-3 md:grid-cols-[1.4fr_repeat(4,1fr)_1.5rem] md:items-center md:gap-3">
                      {content}
                      {canPlan ? (
                        <Button
                          size="sm"
                          variant="outline"
                          className="md:col-span-6 md:justify-self-end"
                          disabled={planning !== null}
                          onClick={() => plan(m)}
                        >
                          {planning === key ? 'Planejando…' : `Planejar até ${shortMonthLabel(m.year, m.month)}`}
                        </Button>
                      ) : (
                        <span />
                      )}
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
