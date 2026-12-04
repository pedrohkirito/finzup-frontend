'use client';

import { useState } from 'react';
import { Check, SlidersHorizontal, Target, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Card } from '@/components/ui/card';
import { CategoryIcon } from '@/components/categories/category-icon';
import { CATEGORY_CARD_CLASS } from '@/components/categories/category-budget-card';
import { ProgressRing } from '@/components/categories/progress-ring';
import { useInvalidateCategories, useUpdateCategory } from '@/hooks/use-categories';
import { ApiError, api } from '@/lib/api';
import { cn, formatCurrency } from '@/lib/utils';
import type { Category, MonthBudget } from '@/types';

const PLAN_GRADIENT: [string, string] = ['#38d4f5', '#03b6e6'];

const formatShare = (value: number) =>
  value > 0 && value < 1 ? '<1%' : `${value.toLocaleString('pt-BR', { maximumFractionDigits: 1 })}%`;

/** Resumo do topo: receita do mês escolhido, quanto já está orçado (limites padrão) e quanto sobra. */
export function DefaultBudgetSummary({
  income,
  budgeted,
  onEditIncome,
}: {
  income: number;
  budgeted: number;
  onEditIncome?: () => void;
}) {
  const free = income - budgeted;
  const pct = income > 0 ? (budgeted / income) * 100 : 0;
  return (
    <Card className="p-4 sm:px-6 sm:py-5">
      <div className="grid grid-cols-3 gap-2">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Receita</p>
          <p className="truncate text-base font-bold tabular-nums text-slate-900 sm:text-2xl dark:text-white">{formatCurrency(income)}</p>
          {onEditIncome && (
            <button
              type="button"
              onClick={onEditIncome}
              className="-mx-1 flex min-h-8 items-center gap-1 px-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300"
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden /> Editar receitas
            </button>
          )}
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Orçado</p>
          <p className="truncate text-base font-bold tabular-nums text-slate-900 sm:text-2xl dark:text-white">{formatCurrency(budgeted)}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{income > 0 ? `${Math.round(pct)}% da receita` : 'Sem receita no mês'}</p>
        </div>
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{free < 0 ? 'Acima' : 'Livre'}</p>
          <p
            className={cn(
              'truncate text-base font-bold tabular-nums sm:text-2xl',
              free < 0 ? 'text-red-600 dark:text-red-400' : 'text-brand-green-700 dark:text-brand-green-400',
            )}
          >
            {formatCurrency(Math.abs(free))}
          </p>
          {income > 0 && <p className="text-xs text-slate-500 dark:text-slate-400">{free < 0 ? 'passa da receita' : `${Math.round(100 - pct)}% sem destino`}</p>}
        </div>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" role="progressbar" aria-valuenow={Math.round(Math.min(pct, 100))} aria-valuemin={0} aria-valuemax={100}>
        <div
          className={cn('h-full rounded-full', free < 0 ? 'bg-red-500' : 'bg-brand-500')}
          style={{ width: `${Math.min(pct, 100)}%` }}
        />
      </div>
    </Card>
  );
}

/** Legenda da visão Orçamento. */
export function DefaultBudgetLegend() {
  return (
    <p className="flex flex-wrap gap-x-3.5 gap-y-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
      <span className="inline-flex items-center gap-1.5">
        <span className="h-2.5 w-2.5 rounded-full border-2 border-brand-500" aria-hidden />% do orçado
      </span>
      <span className="inline-flex items-center gap-1.5 text-brand-700 dark:text-brand-300">
        <Target className="h-3 w-3 shrink-0" aria-hidden />% da receita
      </span>
    </p>
  );
}

function DefaultBudgetCard({
  category,
  color,
  totalBudgeted,
  income,
  budget,
  monthId,
  isMonthOpen,
}: {
  category: Category;
  color: string;
  totalBudgeted: number;
  income: number;
  budget?: MonthBudget;
  monthId?: string;
  isMonthOpen: boolean;
}) {
  const update = useUpdateCategory();
  const invalidate = useInvalidateCategories();
  const [editing, setEditing] = useState(false);
  const [limit, setLimit] = useState(category.defaultLimit);
  const [error, setError] = useState<string | null>(null);
  const has = category.defaultLimit > 0;
  const share = has && totalBudgeted > 0 ? (category.defaultLimit / totalBudgeted) * 100 : 0;
  const incomeShare = has && income > 0 ? (category.defaultLimit / income) * 100 : 0;

  const save = async () => {
    setError(null);
    try {
      await update.mutateAsync({ id: category.id, defaultLimit: limit });
      // Igual à tela do mês: se o mês aberto seguia o padrão, ele acompanha o novo valor.
      const monthWasCustom = !!budget && budget.limit !== category.defaultLimit;
      if (monthId && isMonthOpen && !monthWasCustom && limit !== category.defaultLimit) {
        await api.put(`/months/${monthId}/budgets/${category.id}/limit`, { limitAmount: limit });
        await invalidate();
      }
      setEditing(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Algo deu errado. Tente de novo.');
    }
  };

  const open = () => {
    setLimit(category.defaultLimit);
    setEditing(true);
  };

  return (
    <li className="h-full">
      <div className={cn(CATEGORY_CARD_CLASS, !editing && 'transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.07]')}>
        <div className="flex min-w-0 items-center gap-3">
          <span
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${color}22`, color }}
            aria-hidden
          >
            <CategoryIcon name={category.name} className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{category.name}</p>
            <span
              className={cn(
                'mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold',
                has ? 'bg-brand-500/15 text-brand-700 dark:text-brand-300' : 'bg-slate-500/10 text-slate-600 dark:text-slate-400',
              )}
            >
              {has ? 'Todo mês' : 'Sem limite'}
            </span>
          </div>
        </div>

        {editing ? (
          <div className="mt-4 space-y-2">
            <CurrencyInput
              autoFocus
              value={limit}
              onChange={setLimit}
              aria-label={`Limite padrão de ${category.name}`}
              placeholder="Sem limite"
              onKeyDown={(e) => {
                if (e.key === 'Enter') void save();
                if (e.key === 'Escape') setEditing(false);
              }}
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={() => void save()} disabled={update.isPending}>
                <Check className="h-4 w-4" /> Salvar
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setEditing(false)} aria-label="Cancelar">
                <X className="h-4 w-4" />
              </Button>
            </div>
            {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
          </div>
        ) : (
          <>
            <button
              type="button"
              onClick={open}
              aria-label={`Editar limite padrão de ${category.name}`}
              className="-m-1 mt-3 flex items-center gap-4 rounded-xl p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <ProgressRing percent={share} status={has ? 'ok' : 'none'} size={76} stroke={9} gradient={PLAN_GRADIENT}>
                {has ? (
                  <span className="text-sm font-bold tabular-nums text-brand-700 dark:text-brand-300">{Math.round(share)}%</span>
                ) : (
                  <span className="text-sm font-semibold text-slate-400">—</span>
                )}
              </ProgressRing>
              <span className="min-w-0 flex-1">
                <span className="block text-[11px] font-medium uppercase tracking-wide text-slate-400">Limite padrão</span>
                <span
                  className={cn(
                    'block truncate text-xl font-bold leading-tight tabular-nums',
                    has ? 'text-slate-900 dark:text-white' : 'text-slate-300 dark:text-slate-600',
                  )}
                >
                  {formatCurrency(category.defaultLimit)}
                </span>
                {has ? (
                  <span className="block text-xs text-slate-500 dark:text-slate-400">por mês</span>
                ) : (
                  <span className="block text-xs font-semibold text-brand-600 dark:text-brand-300">Definir limite</span>
                )}
              </span>
            </button>
            <div className="mt-auto flex min-h-7 flex-wrap content-end gap-1.5 pt-3">
              {incomeShare > 0 && (
                <span
                  title="Quanto o limite desta categoria representa da sua receita"
                  className="inline-flex cursor-help items-center gap-1 rounded-full bg-brand-500/15 px-2 py-0.5 text-[11px] font-semibold tabular-nums text-brand-700 dark:text-brand-300"
                >
                  <Target className="h-3 w-3 shrink-0" aria-hidden />
                  {formatShare(incomeShare)} da receita
                </span>
              )}
            </div>
          </>
        )}
      </div>
    </li>
  );
}

/** Grade de cards com só o limite padrão (o que vale todo mês), sem gasto nem limite do mês. */
export function DefaultBudgetGrid({
  items,
  income,
  colorOf,
  budgets,
  monthId,
  isMonthOpen,
}: {
  items: Category[];
  income: number;
  colorOf: (id: string) => string;
  budgets: Map<string, MonthBudget>;
  monthId?: string;
  isMonthOpen: boolean;
}) {
  const totalBudgeted = items.reduce((sum, c) => sum + c.defaultLimit, 0);
  return (
    <ul className="grid auto-rows-fr items-stretch gap-3 md:grid-cols-2 xl:grid-cols-3">
      {items.map((c) => (
        <DefaultBudgetCard
          key={c.id}
          category={c}
          color={colorOf(c.id)}
          totalBudgeted={totalBudgeted}
          income={income}
          budget={budgets.get(c.id)}
          monthId={monthId}
          isMonthOpen={isMonthOpen}
        />
      ))}
    </ul>
  );
}
