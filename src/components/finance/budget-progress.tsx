import { Progress } from '@/components/ui/progress';
import { cn, formatCurrency } from '@/lib/utils';

export function budgetTone(progress: number, overBudget: boolean) {
  if (overBudget) {
    return {
      indicator: 'bg-red-500',
      percent: 'text-red-500 dark:text-red-400',
      chip: 'bg-red-500/15 text-red-600 dark:bg-red-500/15 dark:text-red-400',
      remaining: 'text-red-500 dark:text-red-400',
    };
  }
  if (progress >= 85) {
    return {
      indicator: 'bg-amber-400',
      percent: 'text-amber-600 dark:text-amber-400',
      chip: 'bg-amber-500/15 text-amber-600 dark:bg-amber-500/15 dark:text-amber-400',
      remaining: 'text-amber-600 dark:text-amber-400',
    };
  }
  return {
    indicator: 'bg-brand-green-500',
    percent: 'text-brand-green-700 dark:text-brand-green-400',
    chip: 'bg-brand-green-500/15 text-brand-green-700 dark:bg-brand-green-500/15 dark:text-brand-green-400',
    remaining: 'text-brand-green-700 dark:text-brand-green-400',
  };
}

export function BudgetProgress({
  spent,
  limit,
  progress,
  overBudget,
  hint,
  showPercent = true,
  compact = false,
  className,
}: {
  spent: number;
  limit: number;
  progress: number;
  overBudget: boolean;
  /** Substitui a linha de “restantes” — usado quando o limite ainda não virou orçamento do mês. */
  hint?: string;
  showPercent?: boolean;
  /** Uma linha só: barra fina e legenda curta. Usado na lista de categorias. */
  compact?: boolean;
  className?: string;
}) {
  const tone = budgetTone(progress, overBudget);
  const remaining = limit - spent;
  const capped = limit > 0 ? Math.min(progress, 100) : 0;
  const label = hint
    ? hint
    : remaining >= 0
      ? `${formatCurrency(spent)} de ${formatCurrency(limit)}`
      : `${formatCurrency(Math.abs(remaining))} acima`;

  if (compact) {
    return (
      <div className={className}>
        <Progress
          value={capped}
          className="h-1"
          indicatorClassName={tone.indicator}
          aria-label={`${formatCurrency(spent)} de ${formatCurrency(limit)}`}
        />
        <p className={cn('mt-1 truncate text-xs text-slate-400', !hint && remaining < 0 && tone.remaining)}>
          {label}
          {showPercent && limit > 0 && !hint ? <span className={tone.percent}> · {Math.round(progress)}%</span> : null}
        </p>
      </div>
    );
  }

  return (
    <div className={className}>
      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 truncate text-xs tabular-nums text-slate-500 dark:text-slate-400">
          <span className="font-semibold text-slate-800 dark:text-slate-100">{formatCurrency(spent)}</span>
          <span> / {formatCurrency(limit)}</span>
        </p>
        {showPercent && (
          <span className={cn('shrink-0 text-xs font-bold tabular-nums', tone.percent)}>
            {limit > 0 ? `${Math.round(progress)}%` : '—'}
          </span>
        )}
      </div>
      <Progress
        value={capped}
        className="mt-1.5 h-2"
        indicatorClassName={tone.indicator}
        aria-label={`${formatCurrency(spent)} de ${formatCurrency(limit)}`}
      />
      <p className={cn('mt-1 text-xs font-medium', hint ? 'text-slate-500 dark:text-slate-400' : tone.remaining)}>
        {hint ??
          (remaining >= 0
            ? `${formatCurrency(remaining)} restantes`
            : `${formatCurrency(Math.abs(remaining))} acima`)}
      </p>
    </div>
  );
}
