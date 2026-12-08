import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react';
import { cn, formatCurrency } from '@/lib/utils';
import { changeLabel, formatPercent } from '@/lib/net-worth';
import type { NetWorthChange } from '@/types';

/** Variação em valor e %, verde quando sobe e vermelha quando cai. */
export function ChangeChip({ change, className }: { change: NetWorthChange | null; className?: string }) {
  if (!change) return null;
  const up = change.amount > 0.004;
  const down = change.amount < -0.004;
  const Icon = up ? ArrowUpRight : down ? ArrowDownRight : Minus;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums',
        up && 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
        down && 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300',
        !up && !down && 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300',
        className,
      )}
      title={`Variação em ${changeLabel(change)}`}
    >
      <Icon className="h-3.5 w-3.5" />
      {formatCurrency(Math.abs(change.amount))}
      {change.percent != null && <span className="opacity-80">· {formatPercent(change.percent)}</span>}
    </span>
  );
}
