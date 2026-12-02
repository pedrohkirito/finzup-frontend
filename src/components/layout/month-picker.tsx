'use client';

import { ChevronLeft, ChevronRight, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMonths, useMonthStore } from '@/hooks/use-month';
import { formatMonthShort, formatMonthTitle } from '@/lib/utils';
import { useEffect } from 'react';
import { cn } from '@/lib/utils';

export function MonthPicker({ compact = false }: { compact?: boolean }) {
  const { data: months } = useMonths();
  const { selectedMonthId, setSelectedMonthId } = useMonthStore();

  useEffect(() => {
    if (months?.length && !selectedMonthId) {
      const open = months.find((m) => m.status === 'open') || months[0];
      setSelectedMonthId(open.id);
    }
  }, [months, selectedMonthId, setSelectedMonthId]);

  const currentIndex = months?.findIndex((m) => m.id === selectedMonthId) ?? -1;
  const current = months?.[currentIndex];

  const goTo = (index: number) => {
    if (months && months[index]) setSelectedMonthId(months[index].id);
  };

  if (!current) return null;

  return (
    <div className={cn('flex items-center gap-1.5 sm:gap-2', compact && 'shrink-0')}>
      <Button
        variant="outline"
        size="icon"
        className={cn(compact && 'h-11 w-11 md:h-8 md:w-8')}
        disabled={currentIndex <= 0}
        onClick={() => goTo(currentIndex - 1)}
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
              {current.status === 'closed' && (
                <Lock className="h-3 w-3 text-slate-500" aria-label="Mês fechado" />
              )}
            </span>
          )}
          <span className={cn(compact && 'hidden md:inline')}>{formatMonthTitle(current.year, current.month)}</span>
        </p>
        {current.status === 'closed' && (
          <p className={cn('text-[10px] text-slate-500 sm:text-xs', compact && 'hidden md:block')}>Mês fechado</p>
        )}
      </div>
      <Button
        variant="outline"
        size="icon"
        className={cn(compact && 'h-11 w-11 md:h-8 md:w-8')}
        disabled={!months || currentIndex >= months.length - 1}
        onClick={() => goTo(currentIndex + 1)}
      >
        <ChevronRight className="h-4 w-4" />
      </Button>
    </div>
  );
}
