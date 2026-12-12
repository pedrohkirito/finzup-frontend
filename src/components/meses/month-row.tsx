'use client';

import { ChevronRight, Flag } from 'lucide-react';
import { cn, formatCurrency } from '@/lib/utils';
import { areValuesHidden } from '@/lib/privacy';
import type { OverviewMonth } from '@/hooks/use-months-overview';

const MONTH_NAMES = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho', 'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];

/** "+R$ 1.383,00" / "−R$ 1.737,00". */
export function signedCurrency(value: number) {
  if (areValuesHidden()) return formatCurrency(value);
  return `${value < 0 ? '−' : '+'}${formatCurrency(Math.abs(value))}`;
}

/** Bolinha do mês: cheia quando o mês já existe (lançado), tracejada na previsão. */
export function MonthDot({ month, className }: { month: OverviewMonth; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'h-2.5 w-2.5 shrink-0 rounded-full',
        month.monthId ? 'bg-brand-600 dark:bg-brand-400' : 'border-[1.5px] border-dashed border-brand-400 bg-white dark:bg-transparent',
        className,
      )}
    />
  );
}

/** Linha de um mês na lista: nome, parcela que termina e a sobra. Tocar abre o detalhe. */
export function MonthRow({
  month,
  today,
  onSelect,
}: {
  month: OverviewMonth;
  today: { year: number; month: number };
  onSelect: (m: OverviewMonth) => void;
}) {
  const isToday = month.year === today.year && month.month === today.month;
  const name = `${MONTH_NAMES[month.month - 1]}${month.year !== today.year ? ` ${month.year}` : ''}`;
  const forecast = !month.monthId;
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(month)}
        className={cn(
          'flex min-h-14 w-full items-center gap-3 px-4 py-2 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.04]',
          isToday && 'bg-brand-50/60 dark:bg-white/[0.04]',
        )}
      >
        <MonthDot month={month} />
        <span className="min-w-0 flex-1">
          <span className="flex items-baseline gap-1.5">
            <span className={cn('text-[15px] text-slate-900 dark:text-white', isToday ? 'font-semibold' : 'font-medium')}>{name}</span>
            {isToday && <span className="text-xs font-medium text-brand-700 dark:text-brand-300">hoje</span>}
          </span>
          {month.endings.length > 0 && (
            <span className="mt-0.5 flex items-center gap-1 text-xs text-emerald-700 dark:text-emerald-400">
              <Flag className="h-3 w-3 shrink-0" aria-hidden />
              <span className="truncate">Última parcela: {month.endings.map((e) => e.name).join(', ')}</span>
            </span>
          )}
        </span>
        <span
          className={cn(
            'text-[15px] font-semibold tabular-nums',
            month.net < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400',
            forecast && 'opacity-80',
          )}
        >
          {signedCurrency(month.net)}
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
      </button>
    </li>
  );
}
