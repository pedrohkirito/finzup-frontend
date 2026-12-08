'use client';

import { useState } from 'react';
import { Info, Scale } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ChartCardSkeleton, PageHeaderSkeleton } from '@/components/layout/page-skeletons';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ChangeChip } from '@/components/patrimonio/change-chip';
import { CompositionCard } from '@/components/patrimonio/composition-card';
import { AssetsDebtsChart, NetWorthAreaChart } from '@/components/patrimonio/net-worth-chart';
import { useNetWorth } from '@/hooks/use-net-worth';
import { toChartRows } from '@/lib/net-worth';
import { cn, formatCurrency, formatMonthTitle } from '@/lib/utils';
import type { NetWorthRange } from '@/types';

const RANGES: Array<{ value: NetWorthRange; label: string }> = [
  { value: '6', label: '6 meses' },
  { value: '12', label: '12 meses' },
  { value: 'all', label: 'Tudo' },
];

function isRange(value: string): value is NetWorthRange {
  return RANGES.some((range) => range.value === value);
}

function Loading() {
  return (
    <div className="space-y-6" role="status" aria-busy="true">
      <span className="sr-only">Carregando o patrimônio</span>
      <PageHeaderSkeleton />
      <Card className="p-5 sm:p-6">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-3 h-10 w-56" />
      </Card>
      <ChartCardSkeleton height="h-64" />
    </div>
  );
}

export default function PatrimonioPage() {
  const [range, setRange] = useState<NetWorthRange>('12');
  const { data, isLoading, isError } = useNetWorth(range);

  if (isLoading) return <Loading />;
  if (isError || !data) {
    return (
      <div className="space-y-6">
        <PageHeader title="Patrimônio" />
        <Card className="p-6 text-sm text-slate-500">Não foi possível carregar o patrimônio. Tente de novo em instantes.</Card>
      </div>
    );
  }

  const rows = toChartRows(data.series);
  const { current } = data;
  const negative = current.netWorth < 0;
  const scopeLabel = data.scope.mode === 'space' ? data.scope.name : 'Tudo (consolidado)';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Patrimônio"
        description={`O que você tem menos o que você deve · ${scopeLabel}`}
        actions={
          <Tabs value={range} onValueChange={(value) => isRange(value) && setRange(value)}>
            <TabsList>
              {RANGES.map((item) => (
                <TabsTrigger key={item.value} value={item.value}>
                  {item.label}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
        }
      />

      {!data.hasData ? (
        <Card className="flex flex-col items-center gap-3 p-8 text-center">
          <div className="icon-chip bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
            <Scale className="h-5 w-5" />
          </div>
          <p className="text-sm text-slate-500">Cadastre suas contas e lançamentos para acompanhar o patrimônio.</p>
        </Card>
      ) : (
        <>
          <Card className="space-y-4 p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                  Patrimônio líquido · {formatMonthTitle(current.year, current.month)}
                </p>
                <p className={cn('text-3xl font-bold tracking-tight tabular-nums sm:text-4xl', negative && 'text-red-600 dark:text-red-400')}>
                  {formatCurrency(current.netWorth)}
                </p>
              </div>
              <div className="grid grid-cols-2 gap-x-6 gap-y-1.5">
                {data.changeMonth && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">No mês</p>
                    <ChangeChip change={data.changeMonth} />
                  </div>
                )}
                {data.changeYear && (
                  <div className="space-y-1">
                    <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">
                      {data.changeYear.months === 12 ? 'Em 12 meses' : `Em ${data.changeYear.months} meses`}
                    </p>
                    <ChangeChip change={data.changeYear} />
                  </div>
                )}
              </div>
            </div>
            {rows.length > 1 ? (
              <NetWorthAreaChart rows={rows} />
            ) : (
              <p className="py-8 text-center text-sm text-slate-500">O gráfico aparece a partir do segundo mês de dados.</p>
            )}
            {data.estimatedMonths > 0 && (
              <p className="flex items-center gap-1.5 text-xs text-slate-400">
                <Info className="h-3.5 w-3.5 shrink-0" />
                <span className="inline-block w-5 border-t-2 border-dashed border-sky-400" aria-hidden />
                Tracejado = meses estimados a partir dos seus lançamentos. Os próximos meses ficam exatos.
              </p>
            )}
          </Card>

          <CompositionCard current={current} />

          {rows.length > 1 && (
            <Card className="space-y-3 p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-semibold">Ativos e dívidas</h2>
                <ul className="flex gap-3 text-xs font-medium text-slate-500">
                  <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-brand-green-500" />Ativos</li>
                  <li className="flex items-center gap-1.5"><span className="h-2 w-2 rounded-full bg-red-500" />Dívidas</li>
                </ul>
              </div>
              <AssetsDebtsChart rows={rows} />
            </Card>
          )}
        </>
      )}
    </div>
  );
}
