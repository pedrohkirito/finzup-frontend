'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Check, SlidersHorizontal, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Card } from '@/components/ui/card';
import { CategoryIcon } from '@/components/categories/category-icon';
import { CATEGORY_CARD_CLASS } from '@/components/categories/category-budget-card';
import { ProgressRing } from '@/components/categories/progress-ring';
import { SortableCategories, useCategorySortableDrag, useCategorySortableTransition } from '@/components/categories/sortable-categories';
import { useInvalidateCategories, useReorderCategories, useUpdateCategory } from '@/hooks/use-categories';
import { ApiError, api } from '@/lib/api';
import { cn, formatCurrency } from '@/lib/utils';
import type { Category, MonthBudget } from '@/types';

const PLAN_GRADIENT: [string, string] = ['#38d4f5', '#03b6e6'];

function planRing(defaultLimit: number, income: number) {
  const has = defaultLimit > 0;
  const canMeasure = has && income > 0;
  return {
    has,
    /** Sem receita no mês, o anel fica vazio: não dá para calcular a fatia. */
    percent: canMeasure ? (defaultLimit / income) * 100 : 0,
    showPercent: canMeasure,
  };
}

function formatRingPercent(value: number) {
  return value > 0 && value < 1 ? '<1%' : `${Math.round(value)}%`;
}

/** Resumo do topo: receita, despesas orçadas, investimentos separados e quanto sobra livre. */
export function DefaultBudgetSummary({
  income,
  budgeted,
  invested = 0,
  onEditIncome,
  className,
}: {
  income: number;
  /** Soma dos limites das categorias de despesa. */
  budgeted: number;
  /** Soma dos limites das categorias de investimento. */
  invested?: number;
  onEditIncome?: () => void;
  className?: string;
}) {
  const committed = budgeted + invested;
  const free = income - committed;
  const pctOf = (value: number) => (income > 0 ? (value / income) * 100 : 0);
  const pct = pctOf(committed);
  const expensePct = Math.min(pctOf(budgeted), 100);
  const investPct = Math.min(pctOf(invested), Math.max(0, 100 - expensePct));
  const label = 'text-[11px] font-medium uppercase tracking-wide text-slate-400';
  const value = 'truncate text-base font-bold tabular-nums text-slate-900 sm:text-2xl dark:text-white';
  const hint = 'text-xs text-slate-500 dark:text-slate-400';
  return (
    <Card className={cn('p-4 sm:px-6 sm:py-5', className)}>
      <div className="grid grid-cols-2 gap-x-2 gap-y-3 sm:grid-cols-4">
        <div className="min-w-0">
          <p className={label}>Receita</p>
          <p className={value}>{formatCurrency(income)}</p>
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
          <p className={label}>Despesas</p>
          <p className={value}>{formatCurrency(budgeted)}</p>
          <p className={hint}>{income > 0 ? `${Math.round(pctOf(budgeted))}% da receita` : 'Sem receita no mês'}</p>
        </div>
        <div className="min-w-0">
          <p className={label}>Investimentos</p>
          <p className={cn(value, 'text-violet-600 dark:text-violet-400')}>{formatCurrency(invested)}</p>
          <p className={hint}>{income > 0 ? `${Math.round(pctOf(invested))}% da receita` : 'Sem receita no mês'}</p>
        </div>
        <div className="min-w-0">
          <p className={label}>{free < 0 ? 'Acima' : 'Livre'}</p>
          <p
            className={cn(
              'truncate text-base font-bold tabular-nums sm:text-2xl',
              free < 0 ? 'text-red-600 dark:text-red-400' : 'text-brand-green-700 dark:text-brand-green-400',
            )}
          >
            {formatCurrency(Math.abs(free))}
          </p>
          {income > 0 && <p className={hint}>{free < 0 ? 'passa da receita' : `${Math.round(100 - pct)}% sem destino`}</p>}
        </div>
      </div>
      <div
        className="mt-3 flex h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"
        role="progressbar"
        aria-label="Receita comprometida com despesas e investimentos"
        aria-valuenow={Math.round(Math.min(pct, 100))}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div className={cn('h-full', free < 0 ? 'bg-red-500' : 'bg-brand-500')} style={{ width: `${expensePct}%` }} />
        <div className="h-full bg-violet-500" style={{ width: `${investPct}%` }} />
      </div>
    </Card>
  );
}

/** Corpo visual do card (anel, limite padrão e chip). Também serve no DragOverlay. */
export function DefaultBudgetCardVisual({
  category,
  color,
  income,
  className,
}: {
  category: Category;
  color: string;
  income: number;
  className?: string;
}) {
  const ring = planRing(category.defaultLimit, income);
  return (
    <div className={cn(CATEGORY_CARD_CLASS, className)}>
      <DefaultBudgetCardBody category={category} color={color} ring={ring} />
    </div>
  );
}

function DefaultBudgetCardBody({
  category,
  color,
  ring,
}: {
  category: Category;
  color: string;
  ring: ReturnType<typeof planRing>;
}) {
  const { has, percent, showPercent } = ring;

  return (
    <>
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
      <div className="mt-4 flex items-center gap-4">
        <ProgressRing percent={percent} status={showPercent ? 'ok' : 'none'} size={76} stroke={9} gradient={PLAN_GRADIENT}>
          {showPercent ? (
            <span className="text-sm font-bold tabular-nums text-brand-700 dark:text-brand-300">{formatRingPercent(percent)}</span>
          ) : (
            <span className="text-sm font-semibold text-slate-400">—</span>
          )}
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{category.kind === 'investment' ? 'Para investir' : 'Limite padrão'}</p>
          <p
            className={cn(
              'truncate text-xl font-bold leading-tight tabular-nums',
              has ? 'text-slate-900 dark:text-white' : 'text-slate-300 dark:text-slate-600',
            )}
          >
            {formatCurrency(category.defaultLimit)}
          </p>
          {has ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">por mês</p>
          ) : (
            <p className="text-xs font-semibold text-brand-600 dark:text-brand-300">Definir limite</p>
          )}
        </div>
      </div>
    </>
  );
}

function DefaultBudgetCard({
  category,
  color,
  income,
  budget,
  monthId,
  isMonthOpen,
  canReorder,
}: {
  category: Category;
  color: string;
  income: number;
  budget?: MonthBudget;
  monthId?: string;
  isMonthOpen: boolean;
  canReorder: boolean;
}) {
  const update = useUpdateCategory();
  const invalidate = useInvalidateCategories();
  const [editing, setEditing] = useState(false);
  const [limit, setLimit] = useState(category.defaultLimit);
  const [error, setError] = useState<string | null>(null);
  const ring = planRing(category.defaultLimit, income);

  const sortableTransition = useCategorySortableTransition();
  const { droppingId, settling } = useCategorySortableDrag();
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: category.id,
    disabled: !canReorder || editing,
    animateLayoutChanges: () => false,
    transition: sortableTransition,
  });
  const draggedRef = useRef(false);
  useEffect(() => {
    if (isDragging) draggedRef.current = true;
  }, [isDragging]);
  const suppressClickAfterDrag = (event: { preventDefault: () => void; stopPropagation: () => void }) => {
    if (!draggedRef.current) return;
    event.preventDefault();
    event.stopPropagation();
    draggedRef.current = false;
  };
  const isPlaceholder = isDragging || droppingId === category.id;
  const sortableStyle: CSSProperties = {
    transform: isPlaceholder || settling ? undefined : CSS.Transform.toString(transform),
    transition: settling ? undefined : transition,
  };
  const sortableClass = cn(
    isPlaceholder && 'opacity-40',
    canReorder && !editing && 'cursor-grab select-none touch-callout-none active:cursor-grabbing',
  );
  const dragBind = canReorder && !editing ? { ...attributes, ...listeners } : {};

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

  if (editing) {
    return (
      <li ref={setNodeRef} style={sortableStyle} className={cn('h-full', sortableClass)}>
        <div data-no-dnd className={CATEGORY_CARD_CLASS}>
          <div className="flex min-w-0 items-center gap-3">
            <span
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
              style={{ backgroundColor: `${color}22`, color }}
              aria-hidden
            >
              <CategoryIcon name={category.name} className="h-5 w-5" />
            </span>
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{category.name}</p>
          </div>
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
        </div>
      </li>
    );
  }

  return (
    <li
      ref={setNodeRef}
      data-category-id={category.id}
      style={sortableStyle}
      className={cn('h-full', sortableClass)}
      onContextMenu={canReorder ? (event) => event.preventDefault() : undefined}
      onClickCapture={suppressClickAfterDrag}
      {...dragBind}
    >
      <button
        type="button"
        onClick={open}
        aria-label={`Editar limite padrão de ${category.name}`}
        className={cn(
          CATEGORY_CARD_CLASS,
          'w-full text-left outline-none transition-colors hover:bg-slate-50 focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-white/[0.07]',
        )}
      >
        <DefaultBudgetCardBody category={category} color={color} ring={ring} />
      </button>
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
  const reorder = useReorderCategories();
  const [orderError, setOrderError] = useState<string | null>(null);
  const canReorder = items.length > 1;
  const handleReorder = (ids: string[]) => {
    setOrderError(null);
    reorder.mutate(ids, { onError: () => setOrderError('Não foi possível salvar a nova ordem. Tente de novo.') });
  };
  const overlayOf = (id: string) => {
    const c = items.find((item) => item.id === id);
    if (!c) return null;
    return <DefaultBudgetCardVisual category={c} color={colorOf(c.id)} income={income} />;
  };

  const list = (
    <ul className="grid auto-rows-fr items-stretch gap-3 md:grid-cols-2 xl:grid-cols-3">
      {items.map((c) => (
        <DefaultBudgetCard
          key={c.id}
          category={c}
          color={colorOf(c.id)}
          income={income}
          budget={budgets.get(c.id)}
          monthId={monthId}
          isMonthOpen={isMonthOpen}
          canReorder={canReorder}
        />
      ))}
    </ul>
  );

  return (
    <>
      <SortableCategories
        ids={items.map((c) => c.id)}
        names={new Map(items.map((c) => [c.id, c.name]))}
        grid
        onReorder={handleReorder}
        renderOverlay={overlayOf}
      >
        {list}
      </SortableCategories>
      {orderError && (
        <p role="alert" className="text-xs text-red-600 dark:text-red-400">
          {orderError}
        </p>
      )}
    </>
  );
}
