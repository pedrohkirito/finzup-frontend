'use client';

import Link from 'next/link';
import { ChevronRight, Scale } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useNetWorth } from '@/hooks/use-net-worth';
import { toChartRows } from '@/lib/net-worth';
import { cn, formatCurrency } from '@/lib/utils';
import { ChangeChip } from './change-chip';
import { NetWorthSparkline } from './net-worth-chart';

/** Resumo do patrimônio no dashboard. Só aparece quando há algum dado. */
export function NetWorthCard() {
  const { data } = useNetWorth('6');
  if (!data || !data.hasData) return null;
  const rows = toChartRows(data.series);
  const negative = data.current.netWorth < 0;
  return (
    <Link href="/dashboard/patrimonio" className="card-reveal block">
      <Card className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-slate-50 sm:p-5 dark:hover:bg-white/[0.06]">
        <div className="flex min-w-0 items-center gap-4">
          <div className="icon-chip bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300">
            <Scale className="h-4 w-4" />
          </div>
          <div className="min-w-0 space-y-1">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Patrimônio</p>
            <p className={cn('truncate text-xl font-bold tracking-tight tabular-nums', negative && 'text-red-600 dark:text-red-400')}>
              {formatCurrency(data.current.netWorth)}
            </p>
            <ChangeChip change={data.changeMonth} />
          </div>
        </div>
        <div className="flex items-center gap-3">
          {rows.length > 1 && <NetWorthSparkline rows={rows} />}
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
        </div>
      </Card>
    </Link>
  );
}
