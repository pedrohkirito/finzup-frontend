'use client';

import { Scale, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CategoryDonut } from '@/components/categories/spending-overview';
import { buildDonutSlices, STATUS_STYLE, type BudgetStatus } from '@/lib/category-visuals';
import { cn, formatCurrency } from '@/lib/utils';
import type { IncomePlan, IncomePlanStatus } from '@/types';

const LIVRE_COLOR = '#cbd5e1';

type LimitRow = { id: string; name: string; value: number; color: string };
type View = { status: BudgetStatus; label: string; message: string };

const percent = (value: number) => `${Math.round(value)}%`;

/** Textos do estado: reaproveita as cores do anel das categorias (verde / amarelo / vermelho / cinza). */
export function describePlan(plan: IncomePlan): View {
  const left = formatCurrency(Math.abs(plan.unbudgeted));
  if (plan.status === 'sem_receita') {
    return {
      status: 'none',
      label: 'Sem receita',
      message: 'Nenhuma receita entra na comparação neste mês. Lance uma receita ou escolha quais receitas contar.',
    };
  }
  if (plan.budgeted + (plan.investmentBudgeted ?? 0) <= 0) {
    return {
      status: 'none',
      label: 'Sem limites',
      message: 'Você ainda não definiu limites nas categorias. Defina os limites para comparar com a receita.',
    };
  }
  const byStatus: Record<Exclude<IncomePlanStatus, 'sem_receita'>, View> = {
    saudavel: {
      status: 'ok',
      label: 'Saudável',
      message: `Você estimou ${percent(plan.commitmentPercent)} da receita nos orçamentos e deixou ${left} livres.`,
    },
    apertado: {
      status: 'warn',
      label: 'Apertado',
      message: `Você estimou ${percent(plan.commitmentPercent)} da receita nos orçamentos e deixou só ${left} livres: pouco espaço para imprevistos e para guardar.`,
    },
    acima: {
      status: 'over',
      label: 'Acima da receita',
      message: `Os limites somam ${left} a mais do que a receita. Reduza algum limite ou inclua mais receitas na conta.`,
    },
  };
  return byStatus[plan.status];
}

function formatPct(value: number) {
  return value < 1 && value > 0 ? '<1%' : `${Math.round(value)}%`;
}

/** Fatias dos limites em relação à receita selecionada, com a fatia Livre quando sobra. */
export function buildLimitSlices(limits: LimitRow[], income: number, budgeted: number) {
  const grouped = buildDonutSlices(limits);
  const over = income > 0 && budgeted > income;
  const slices = grouped.map((slice) => ({
    ...slice,
    pct: income > 0 ? (slice.value / income) * 100 : 0,
  }));
  if (!over && income > budgeted && income > 0) {
    const free = income - budgeted;
    slices.push({ id: 'livre', name: 'Livre', value: free, pct: (free / income) * 100, color: LIVRE_COLOR });
  }
  return { slices, over, scale: over ? budgeted : Math.max(income, 1) };
}

export function IncomeBudgetCard({
  plan,
  limits,
  monthTitle,
  onConfigure,
  hideSpent = false,
}: {
  plan: IncomePlan;
  limits: LimitRow[];
  monthTitle: string;
  onConfigure: () => void;
  /** Esconde o gasto do mês (visão Orçamento: só limites padrão x receita). */
  hideSpent?: boolean;
}) {
  const view = describePlan(plan);
  const style = STATUS_STYLE[view.status];
  const included = plan.sources.filter((s) => s.included).length;
  const sourcesLabel =
    plan.sources.length === 0
      ? 'sem receitas cadastradas'
      : plan.isDefault
        ? `todas as receitas (${plan.sources.length})`
        : `${included} de ${plan.sources.length} receitas`;
  const over = plan.income > 0 && plan.unbudgeted < 0;
  const spentOverIncome = plan.income > 0 && plan.spent > plan.income;
  // Despesas orçadas + investimentos: o que sobra é a fatia Livre.
  const committed = plan.budgeted + (plan.investmentBudgeted ?? 0);
  const { slices, scale } = buildLimitSlices(limits, plan.income, committed);
  const showDonut = plan.income > 0 && slices.length > 0;

  return (
    <section
      aria-label="Orçamento x Receitas"
      className="flex h-full flex-col rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-5 dark:border-white/10 dark:bg-white/[0.05] dark:shadow-none"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-300" aria-hidden>
            <Scale className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Orçamento x Receitas</h2>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {monthTitle} · {sourcesLabel}
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onConfigure} className="min-h-11 w-full shrink-0 sm:min-h-9 sm:w-auto">
          <SlidersHorizontal className="h-4 w-4" /> Configurar receitas
        </Button>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold', style.chip)}>{view.label}</span>
        <p className="min-w-0 flex-1 text-sm leading-snug text-slate-600 dark:text-slate-300">{view.message}</p>
      </div>

      {over && (
        <p className="mt-3 rounded-xl bg-red-500/10 px-3 py-2 text-sm font-semibold text-red-600 dark:text-red-400">
          Acima em {formatCurrency(Math.abs(plan.unbudgeted))}
        </p>
      )}

      {showDonut ? (
        <div className="mt-4 flex min-h-0 flex-1 flex-col gap-5 sm:flex-row sm:items-center">
          <CategoryDonut
            slices={slices}
            total={scale}
            centerLabel="Orçado"
            centerValue={<span className={style.text}>{percent(plan.commitmentPercent)}</span>}
            ariaLabel={`Limites em relação à receita: ${slices.map((s) => `${s.name} ${s.pct.toFixed(0)}%`).join(', ')}`}
          />
          <ul className="min-w-0 flex-1 space-y-2">
            <li className="flex items-center gap-2.5 text-[11px] font-medium text-slate-400" aria-hidden>
              <span className="h-2.5 w-2.5 shrink-0" />
              <span className="min-w-0 flex-1" />
              <span className="shrink-0">Limite</span>
              <span className="w-10 shrink-0 text-right">%</span>
            </li>
            {slices.map((slice) => (
              <li key={slice.id} className="flex items-center gap-2.5 text-sm">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: slice.color }} aria-hidden />
                <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-200">{slice.name}</span>
                <span className="shrink-0 tabular-nums text-slate-500 dark:text-slate-400">{formatCurrency(slice.value)}</span>
                <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                  {formatPct(slice.pct)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ) : (
        <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">{view.message}</p>
      )}

      <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 pt-4 text-xs text-slate-500 dark:text-slate-400">
        <p>
          Receita:{' '}
          <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">{formatCurrency(plan.income)}</span>
          {' · '}
          Orçado:{' '}
          <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">{formatCurrency(plan.budgeted)}</span>
          {(plan.investmentBudgeted ?? 0) > 0 && (
            <>
              {' · '}
              Investimentos:{' '}
              <span className="font-semibold tabular-nums text-violet-600 dark:text-violet-400">{formatCurrency(plan.investmentBudgeted ?? 0)}</span>
            </>
          )}
        </p>
        {!hideSpent && (
        <p>
          Gasto até agora:{' '}
          <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">{formatCurrency(plan.spent)}</span>
          {plan.income > 0 && <span> · {percent(plan.spentPercent)} da receita</span>}
          {spentOverIncome && <span className="font-semibold text-red-600 dark:text-red-400"> · já passou da receita do mês</span>}
        </p>
        )}
      </div>
    </section>
  );
}
