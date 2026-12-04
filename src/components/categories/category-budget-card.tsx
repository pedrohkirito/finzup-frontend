'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { Target, Wallet } from 'lucide-react';
import { CategoryIcon } from '@/components/categories/category-icon';
import { ProgressRing } from '@/components/categories/progress-ring';
import { STATUS_STYLE, budgetPercent, budgetStatus } from '@/lib/category-visuals';
import { cn, formatCurrency } from '@/lib/utils';

export const CATEGORY_CARD_CLASS =
  'rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/10 dark:bg-white/[0.05] dark:shadow-none';

const SPEND_HINT = 'Fatia desta categoria no total que você gastou no mês';
const INCOME_HINT = 'Quanto o limite desta categoria representa da sua receita';

function formatSharePercent(value: number) {
  return value > 0 && value < 1 ? '<1%' : `${Math.round(value)}%`;
}

function ShareIndicator({ kind, value }: { kind: 'spend' | 'income'; value: number }) {
  const isSpend = kind === 'spend';
  const Icon = isSpend ? Wallet : Target;
  const label = `${formatSharePercent(value)} ${isSpend ? 'dos gastos' : 'da receita'}`;
  const hint = isSpend ? SPEND_HINT : INCOME_HINT;
  return (
    <span
      title={hint}
      aria-label={`${label}. ${hint}`}
      className={cn(
        'inline-flex cursor-help items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold tabular-nums',
        isSpend
          ? 'bg-slate-100 text-slate-600 dark:bg-white/10 dark:text-slate-300'
          : 'bg-brand-500/15 text-brand-700 dark:text-brand-300',
      )}
    >
      <Icon className="h-3 w-3 shrink-0" aria-hidden />
      {label}
    </span>
  );
}

/** Legenda dos indicadores de fatia de gasto e de limite vs receita. */
export function CategoryShareLegend({ className }: { className?: string }) {
  return (
    <p className={cn('flex flex-wrap gap-x-3.5 gap-y-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400', className)}>
      <span className="inline-flex items-center gap-1.5">
        <Wallet className="h-3 w-3 shrink-0" aria-hidden />
        % dos gastos
      </span>
      <span className="inline-flex items-center gap-1.5 text-brand-700 dark:text-brand-300">
        <Target className="h-3 w-3 shrink-0" aria-hidden />
        % da receita (o limite)
      </span>
    </p>
  );
}

/** Card visual da categoria: ícone, selo de status, anel de progresso e gasto vs limite. */
export function CategoryBudgetCard({
  name,
  spent,
  limit,
  color,
  href,
  menu,
  dragHandle,
  footer,
  className,
  spendShare,
  incomeShare,
}: {
  name: string;
  spent: number;
  limit: number;
  color: string;
  href?: string;
  menu?: ReactNode;
  /** Alça de arrastar (reordenar), ao lado do menu. */
  dragHandle?: ReactNode;
  footer?: ReactNode;
  className?: string;
  /** Percentual do gasto desta categoria no total gasto do mês. Só exibido quando informado. */
  spendShare?: number;
  /** Percentual do limite desta categoria na receita configurada. Só exibido quando informado. */
  incomeShare?: number;
}) {
  const status = budgetStatus(spent, limit);
  const style = STATUS_STYLE[status];
  const percent = budgetPercent(spent, limit);
  const left = limit - spent;
  const showSpendShare = spendShare != null && spendShare > 0;
  const showIncomeShare = incomeShare != null && incomeShare > 0;
  const shares =
    showSpendShare || showIncomeShare ? (
      <div className="mt-3 flex flex-wrap gap-1.5">
        {showSpendShare ? <ShareIndicator kind="spend" value={spendShare} /> : null}
        {showIncomeShare ? <ShareIndicator kind="income" value={incomeShare} /> : null}
      </div>
    ) : null;

  const title = (
    <div className="flex min-w-0 flex-1 items-center gap-3">
      <span
        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
        style={{ backgroundColor: `${color}22`, color }}
        aria-hidden
      >
        <CategoryIcon name={name} className="h-5 w-5" />
      </span>
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{name}</p>
        <span className={cn('mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold', style.chip)}>
          {style.label}
        </span>
      </div>
    </div>
  );

  const progress = (
    <div className="mt-4 flex items-center gap-4">
      <ProgressRing percent={percent} status={status} size={76} stroke={9}>
        {status === 'none' ? (
          <span className="text-sm font-semibold text-slate-400">—</span>
        ) : (
          <span className={cn('text-sm font-bold tabular-nums', style.text)}>{Math.round(percent)}%</span>
        )}
      </ProgressRing>
      <div className="min-w-0 flex-1">
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Gasto</p>
        <p className="truncate text-xl font-bold leading-tight tabular-nums text-slate-900 dark:text-white">
          {formatCurrency(spent)}
        </p>
        {status === 'none' ? (
          footer
        ) : (
          <>
            <p className="truncate text-xs tabular-nums text-slate-500 dark:text-slate-400">de {formatCurrency(limit)}</p>
            <p className={cn('mt-1 truncate text-xs font-semibold tabular-nums', style.text)}>
              {left >= 0 ? `${formatCurrency(left)} disponíveis` : `${formatCurrency(Math.abs(left))} acima do limite`}
            </p>
          </>
        )}
      </div>
    </div>
  );

  return (
    <div className={cn(CATEGORY_CARD_CLASS, href && 'transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.07]', className)}>
      <div className="flex items-start gap-1">
        {href ? (
          <Link
            href={href}
            className="-m-1 min-w-0 flex-1 rounded-xl p-1 outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            aria-label={`Abrir ${name}`}
          >
            {title}
            {progress}
          </Link>
        ) : (
          <div className="min-w-0 flex-1">
            {title}
            {progress}
          </div>
        )}
        {menu || dragHandle ? (
          <div className="flex shrink-0 items-center">
            {dragHandle}
            {menu}
          </div>
        ) : null}
      </div>
      {shares}
    </div>
  );
}
