'use client';

import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight, Lock, Plus } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { useMonths, useMonthStore } from '@/hooks/use-month';
import { api } from '@/lib/api';
import { formatMonthShort, formatMonthTitle, cn } from '@/lib/utils';
import { defaultMonth, MAX_PLANNED_MONTHS_AHEAD, monthIndex, todayYearMonth } from '@/lib/year-month';
import type { FinancialMonth } from '@/types';

/**
 * Seletor de mês em ordem cronológica: a seta da esquerda vai para o mês anterior e a da direita para o
 * seguinte. No último mês, a da direita planeja o próximo (ele nasce com os recorrentes e as parcelas).
 */
export function MonthPicker({ compact = false }: { compact?: boolean }) {
  const { data: months } = useMonths();
  const { selectedMonthId, setSelectedMonthId } = useMonthStore();
  const queryClient = useQueryClient();
  const [planning, setPlanning] = useState(false);

  const sorted = months ? [...months].sort((a, b) => monthIndex(a.year, a.month) - monthIndex(b.year, b.month)) : undefined;

  useEffect(() => {
    if (months?.length && !selectedMonthId) {
      const initial = defaultMonth(months);
      if (initial) setSelectedMonthId(initial.id);
    }
  }, [months, selectedMonthId, setSelectedMonthId]);

  const currentIndex = sorted?.findIndex((m) => m.id === selectedMonthId) ?? -1;
  const current = sorted?.[currentIndex];
  if (!sorted || !current) return null;

  const today = todayYearMonth();
  const todayIdx = monthIndex(today.year, today.month);
  const currentIdx = monthIndex(current.year, current.month);
  const isLast = currentIndex === sorted.length - 1;
  const canPlanNext = isLast && currentIdx + 1 <= todayIdx + MAX_PLANNED_MONTHS_AHEAD;
  const isPlanned = currentIdx > todayIdx;
  const nextLabel = (() => {
    const i = currentIdx + 1;
    return formatMonthTitle(Math.floor(i / 12), (i % 12) + 1);
  })();

  const planNext = async () => {
    const i = currentIdx + 1;
    setPlanning(true);
    try {
      const created = await api.post<FinancialMonth>('/months', { year: Math.floor(i / 12), month: (i % 12) + 1 });
      await queryClient.invalidateQueries({ queryKey: ['months'] });
      setSelectedMonthId(created.id);
    } finally {
      setPlanning(false);
    }
  };

  const goNext = () => {
    if (!isLast) setSelectedMonthId(sorted[currentIndex + 1].id);
    else if (canPlanNext) void planNext();
  };

  const nextTitle = isLast ? (canPlanNext ? `Planejar ${nextLabel}` : 'Limite de meses planejados') : 'Mês seguinte';

  return (
    <div className={cn('flex items-center gap-1.5 sm:gap-2', compact && 'shrink-0')}>
      <Button
        variant="outline"
        size="icon"
        className={cn(compact && 'h-11 w-11 md:h-8 md:w-8')}
        disabled={currentIndex <= 0}
        onClick={() => setSelectedMonthId(sorted[currentIndex - 1].id)}
        aria-label="Mês anterior"
        title="Mês anterior"
      >
        <ChevronLeft className="h-4 w-4" />
      </Button>
      <div
        className={cn(
          'text-center',
          compact ? 'min-w-[4.75rem] md:min-w-[7.5rem]' : 'min-w-[10rem] sm:min-w-[11rem]',
        )}
      >
        <p className={cn('font-semibold text-slate-900 dark:text-white', compact ? 'text-sm' : 'text-base')}>
          {compact && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap md:hidden">
              {formatMonthShort(current.year, current.month)}
              {current.status === 'closed' && <Lock className="h-3 w-3 text-slate-500" aria-label="Mês fechado" />}
            </span>
          )}
          <span className={cn(compact && 'hidden md:inline')}>{formatMonthTitle(current.year, current.month)}</span>
        </p>
        {current.status === 'closed' ? (
          <p className={cn('text-[10px] text-slate-500 sm:text-xs', compact && 'hidden md:block')}>Mês fechado</p>
        ) : (
          isPlanned && <p className={cn('text-[10px] text-slate-500 sm:text-xs', compact && 'hidden md:block')}>Mês planejado</p>
        )}
      </div>
      <Button
        variant="outline"
        size="icon"
        className={cn(compact && 'h-11 w-11 md:h-8 md:w-8')}
        disabled={planning || (isLast && !canPlanNext)}
        onClick={goNext}
        aria-label={nextTitle}
        title={nextTitle}
      >
        {isLast && canPlanNext ? <Plus className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
      </Button>
    </div>
  );
}
