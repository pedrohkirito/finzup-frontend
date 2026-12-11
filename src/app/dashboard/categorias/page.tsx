'use client';

import { Suspense, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useSearchParams } from 'next/navigation';
import { useQuery } from '@tanstack/react-query';
import { Archive, ArchiveRestore, Check, ChevronDown, Loader2, MoreVertical, Pencil, Plus, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Input } from '@/components/ui/input';
import { BudgetSuggestionDialog } from '@/components/categories/budget-suggestion-dialog';
import { CategoryBudgetCard, CategoryShareLegend } from '@/components/categories/category-budget-card';
import { CategoryDetailDialog } from '@/components/categories/category-detail-dialog';
import { CategoryIcon } from '@/components/categories/category-icon';
import { DefaultBudgetGrid, DefaultBudgetSummary } from '@/components/categories/default-budget-view';
import { IncomeBudgetCard } from '@/components/categories/income-budget-card';
import { IncomeSourcesDialog } from '@/components/categories/income-sources-dialog';
import { SortableCategories, useCategorySortableDrag, useCategorySortableTransition } from '@/components/categories/sortable-categories';
import { SpendingOverview } from '@/components/categories/spending-overview';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useIncomePlan, usePlanIncome } from '@/hooks/use-income-plan';
import { useMonthStore, useMonths, useIsMonthEditable } from '@/hooks/use-month';
import { useActiveSpaces, useEffectiveSpace } from '@/hooks/use-spaces';
import {
  useAddDefaultCategories,
  useCategories,
  useCreateCategory,
  useDeleteCategory,
  useInvalidateCategories,
  useReorderCategories,
  useUpdateCategory,
} from '@/hooks/use-categories';
import { ApiError, api } from '@/lib/api';
import { categoryColorFromId, sortCategories } from '@/lib/category-visuals';
import { cn, formatMonthTitle } from '@/lib/utils';
import { kindHasLimit, type Category, type CategoryKind, type FinanceScope, type IncomePlan, type IncomePlanStatus, type MonthBudget, type PlanIncome } from '@/types';
import { CategoriesPageSkeleton } from '@/components/layout/page-skeletons';

const CARD_CLASS =
  'rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/10 dark:bg-white/[0.05] dark:shadow-none';

function errorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : 'Algo deu errado. Tente de novo.';
}

/** Mesma regra da comparação do mês, mas com a soma dos limites padrão e a receita da visão Orçamento. */
function planIncomeChart(plan: PlanIncome, budgeted: number): IncomePlan {
  const income = plan.income;
  const unbudgeted = Math.round((income - budgeted) * 100) / 100;
  const commitmentPercent = income > 0 ? Math.round((budgeted / income) * 10000) / 100 : 0;
  const status: IncomePlanStatus =
    income <= 0 ? 'sem_receita' : budgeted > income ? 'acima' : commitmentPercent >= 90 ? 'apertado' : 'saudavel';
  return {
    spaceId: plan.spaceId,
    settings: plan.settings,
    isDefault: plan.isDefault,
    sources: plan.sources,
    income,
    budgeted,
    spent: 0,
    unbudgeted,
    commitmentPercent,
    spentPercent: 0,
    status,
  };
}



function CategoryRow({
  category,
  limitLabel,
  budget,
  monthId,
  isMonthOpen,
  color,
  spendShare,
  incomeShare,
  canReorder,
  onOpen,
}: {
  category: Category;
  limitLabel: string;
  budget?: MonthBudget;
  monthId?: string;
  isMonthOpen: boolean;
  color: string;
  spendShare?: number;
  incomeShare?: number;
  canReorder: boolean;
  onOpen: () => void;
}) {
  const isExpense = kindHasLimit(category.kind);
  const update = useUpdateCategory();
  const remove = useDeleteCategory();
  const invalidate = useInvalidateCategories();
  const [editing, setEditing] = useState(false);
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
  // O item original fica no lugar (sem o transform do ponteiro); quem segue o cursor é o DragOverlay.
  // Assim o drop não pinta um frame com o card de volta à posição antiga.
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
  const [name, setName] = useState(category.name);
  const [limit, setLimit] = useState(category.defaultLimit);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [showMonth, setShowMonth] = useState(false);
  const [monthLimit, setMonthLimit] = useState(budget?.limit ?? category.defaultLimit);
  const [savingMonth, setSavingMonth] = useState(false);

  const save = async () => {
    setError(null);
    try {
      await new Promise<void>((resolve, reject) => {
        update.mutate(
          {
            id: category.id,
            ...(name.trim() !== category.name && { name: name.trim() }),
            ...(isExpense && limit !== category.defaultLimit && { defaultLimit: limit }),
          },
          { onSuccess: () => resolve(), onError: reject },
        );
      });
      const monthWasCustom = !!budget && budget.limit !== category.defaultLimit;
      if (
        isExpense &&
        monthId &&
        isMonthOpen &&
        !monthWasCustom &&
        limit !== category.defaultLimit
      ) {
        await api.put(`/months/${monthId}/budgets/${category.id}/limit`, { limitAmount: limit });
        await invalidate();
      }
      setEditing(false);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  const archiveOrDelete = async () => {
    setError(null);
    try {
      const result = await remove.mutateAsync(category.id);
      if (result.archived) setNotice(result.message);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  if (editing) {
    return (
      <li ref={setNodeRef} style={sortableStyle} className={cn('space-y-2', isExpense ? CARD_CLASS : 'py-3', sortableClass)}>
        <div className="flex flex-wrap items-center gap-2">
          <Input
            autoFocus
            value={name}
            maxLength={60}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void save()}
            aria-label="Nome da categoria"
            className="min-w-0 flex-1 basis-full sm:basis-[min(100%,12rem)]"
          />
          {isExpense && (
            <CurrencyInput
              value={limit}
              onChange={setLimit}
              aria-label={limitLabel}
              placeholder="Sem limite"
              className="w-full shrink-0 sm:w-40"
            />
          )}
          <div className="flex shrink-0 gap-2">
            <Button size="sm" onClick={() => void save()}>
              <Check className="h-4 w-4" /> Salvar
            </Button>
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setEditing(false);
                setName(category.name);
                setLimit(category.defaultLimit);
              }}
            >
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>
        {isExpense && (
          <p className="text-xs text-slate-500">
            {category.kind === 'investment'
              ? 'Quanto separar por mês para investir. Deixe em R$ 0,00 para só acompanhar os aportes.'
              : `${limitLabel} mensal. Deixe em R$ 0,00 para só acompanhar o gasto.`}
          </p>
        )}
        {error && <p className="text-xs text-red-600 dark:text-red-400">{error}</p>}
      </li>
    );
  }

  const chip = (
    <span
      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
      style={{ backgroundColor: `${color}22`, color }}
      aria-hidden
    >
      <CategoryIcon name={category.name} className="h-5 w-5" />
    </span>
  );

  const menu = (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          size="icon"
          variant="ghost"
          data-no-dnd
          className="-mr-2 h-11 w-11 shrink-0 text-slate-500"
          aria-label={`Opções de ${category.name}`}
        >
          {remove.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <MoreVertical className="h-4 w-4" />}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => setEditing(true)}>
          <Pencil className="h-4 w-4" /> Editar
        </DropdownMenuItem>
        {isExpense && isMonthOpen && monthId && (
          <DropdownMenuItem onSelect={() => {
              setMonthLimit(budget?.limit ?? category.defaultLimit);
              setShowMonth(true);
            }}>
            <SlidersHorizontal className="h-4 w-4" /> Limite deste mês
          </DropdownMenuItem>
        )}
        <DropdownMenuItem
          className="text-red-600 data-[highlighted]:bg-red-50 dark:text-red-400 dark:data-[highlighted]:bg-red-500/10"
          onSelect={() => void archiveOrDelete()}
        >
          <Archive className="h-4 w-4" /> Remover
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const messages = (notice || error) && (
    <p className={cn('mt-2 text-xs', error ? 'text-red-600 dark:text-red-400' : 'text-slate-500')}>{error ?? notice}</p>
  );

  const monthEditor = isExpense && isMonthOpen && monthId && showMonth && (
    <div data-no-dnd className="mt-3 rounded-xl bg-slate-50 p-3 dark:bg-white/[0.04]">
      <p className="mb-2 text-xs font-medium text-slate-500 dark:text-slate-400">Limite só deste mês</p>
      <div className="flex flex-wrap items-center gap-2">
        <CurrencyInput
          value={monthLimit}
          onChange={setMonthLimit}
          aria-label={`Limite de ${category.name} neste mês`}
          className="min-w-0 flex-1 basis-40"
        />
        <Button
          size="sm"
          disabled={savingMonth}
          onClick={async () => {
            setSavingMonth(true);
            setError(null);
            try {
              await api.put(`/months/${monthId}/budgets/${category.id}/limit`, { limitAmount: monthLimit });
              await invalidate();
              setShowMonth(false);
            } catch (err) {
              setError(errorMessage(err));
            } finally {
              setSavingMonth(false);
            }
          }}
        >
          {savingMonth ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Salvar'}
        </Button>
        <Button size="sm" variant="ghost" onClick={() => setShowMonth(false)} aria-label="Cancelar">
          <X className="h-4 w-4" />
        </Button>
      </div>
    </div>
  );

  if (!isExpense) {
    return (
      <li
        ref={setNodeRef}
        data-category-id={category.id}
        style={sortableStyle}
        className={cn('flex min-h-14 items-center py-2.5', sortableClass)}
        onContextMenu={canReorder ? (event) => event.preventDefault() : undefined}
        onClickCapture={suppressClickAfterDrag}
        {...dragBind}
      >
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpen}
            className="-m-1 flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl p-1 text-left outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
          >
            {chip}
            <p className="min-w-0 flex-1 truncate text-sm font-medium text-slate-900 dark:text-white">{category.name}</p>
          </button>
          {category.isDefault && <span className="sr-only">Categoria padrão</span>}
          <div data-no-dnd className="shrink-0">{menu}</div>
        </div>
        {messages}
      </li>
    );
  }

  const spent = budget?.spent ?? 0;
  const budgetLimit = budget?.limit ?? category.defaultLimit;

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
      <CategoryBudgetCard
        name={category.name}
        spent={spent}
        limit={budgetLimit}
        color={color}
        onOpen={onOpen}
        menu={menu}
        spendShare={spendShare}
        incomeShare={incomeShare}
        variant={category.kind === 'investment' ? 'investment' : 'expense'}
        footer={
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="-mx-1 mt-0.5 flex min-h-11 items-center px-1 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300"
          >
            Definir limite
          </button>
        }
      />
      {category.isDefault && <span className="sr-only">Categoria padrão</span>}
      {messages}
      {monthEditor}
    </li>
  );
}

function AddCategory({ kind, scope, spaceId }: { kind: CategoryKind; scope: FinanceScope; spaceId?: string }) {
  const create = useCreateCategory();
  const [name, setName] = useState('');
  const [limit, setLimit] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const submit = async () => {
    if (!name.trim()) return;
    setError(null);
    try {
      await create.mutateAsync({
        name: name.trim(),
        kind,
        ...(spaceId ? { spaceId } : { scope }),
        ...(kindHasLimit(kind) && limit > 0 && { defaultLimit: limit }),
      });
      setName('');
      setLimit(0);
    } catch (err) {
      setError(errorMessage(err));
    }
  };

  return (
    <div className="pt-3">
      <div className="flex flex-wrap gap-2">
        <Input
          placeholder={
            kind === 'income' ? 'Nova categoria de receita' : kind === 'investment' ? 'Nova categoria de investimento' : 'Nova categoria de despesa'
          }
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && void submit()}
          className="min-w-0 flex-1 basis-full sm:basis-[min(100%,12rem)]"
        />
        {kindHasLimit(kind) && (
          <CurrencyInput
            value={limit}
            onChange={setLimit}
            aria-label="Limite mensal"
            placeholder="Sem limite"
            className="w-full shrink-0 sm:w-36"
          />
        )}
        <Button variant="outline" onClick={submit} disabled={create.isPending || !name.trim()} className="shrink-0">
          {create.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4" />}
          <span className="hidden sm:inline">Adicionar</span>
        </Button>
      </div>
      {error && <p className="mt-1 text-xs text-red-600 dark:text-red-400">{error}</p>}
    </div>
  );
}

function CategoryGroup({
  title,
  kind,
  scope,
  spaceId,
  items,
  limitLabel,
  budgets,
  monthId,
  isMonthOpen,
  colorOf,
  spendTotal,
  income,
}: {
  title: string;
  kind: CategoryKind;
  scope: FinanceScope;
  spaceId?: string;
  items: Category[];
  limitLabel: string;
  budgets: Map<string, MonthBudget>;
  monthId?: string;
  isMonthOpen: boolean;
  colorOf: (id: string) => string;
  spendTotal?: number;
  income?: number;
}) {
  const reorder = useReorderCategories();
  const [orderError, setOrderError] = useState<string | null>(null);
  const [openId, setOpenId] = useState<string | null>(null);
  const canReorder = items.length > 1;
  const handleReorder = (ids: string[]) => {
    setOrderError(null);
    reorder.mutate(ids, { onError: () => setOrderError('Não foi possível salvar a nova ordem. Tente de novo.') });
  };
  const overlayOf = (id: string) => {
    const c = items.find((item) => item.id === id);
    if (!c) return null;
    if (kindHasLimit(c.kind)) {
      const budget = budgets.get(c.id);
      const spent = budget?.spent ?? 0;
      const limit = budget?.limit ?? c.defaultLimit;
      return (
        <CategoryBudgetCard
          name={c.name}
          spent={spent}
          limit={limit}
          color={colorOf(c.id)}
          spendShare={c.kind === 'expense' && spendTotal && spendTotal > 0 && spent > 0 ? (spent / spendTotal) * 100 : undefined}
          incomeShare={income && income > 0 && limit > 0 ? (limit / income) * 100 : undefined}
          variant={c.kind === 'investment' ? 'investment' : 'expense'}
        />
      );
    }
    return (
      <div className="flex items-center gap-3 rounded-xl bg-white px-3 py-2.5 shadow-sm dark:bg-slate-900">
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${colorOf(c.id)}22`, color: colorOf(c.id) }}
          aria-hidden
        >
          <CategoryIcon name={c.name} className="h-5 w-5" />
        </span>
        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">{c.name}</p>
      </div>
    );
  };
  const sortable = (grid: boolean, list: ReactNode) => (
    <SortableCategories
      ids={items.map((c) => c.id)}
      names={new Map(items.map((c) => [c.id, c.name]))}
      grid={grid}
      onReorder={handleReorder}
      renderOverlay={overlayOf}
    >
      {list}
    </SortableCategories>
  );
  const rows = items.map((c) => {
    const budget = budgets.get(c.id);
    const spent = budget?.spent ?? 0;
    const limit = budget?.limit ?? c.defaultLimit;
    return (
      <CategoryRow
        key={c.id}
        category={c}
        limitLabel={limitLabel}
        budget={budget}
        monthId={monthId}
        isMonthOpen={isMonthOpen}
        canReorder={canReorder}
        color={colorOf(c.id)}
        spendShare={kind === 'expense' && spendTotal && spendTotal > 0 && spent > 0 ? (spent / spendTotal) * 100 : undefined}
        incomeShare={kindHasLimit(kind) && income && income > 0 && limit > 0 ? (limit / income) * 100 : undefined}
        onOpen={() => setOpenId(c.id)}
      />
    );
  });

  if (kindHasLimit(kind)) {
    return (
      <section className="min-w-0 space-y-3">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          {title} <span className="text-sm font-normal text-slate-400">· {items.length}</span>
        </h2>
        {items.length > 0 && kind === 'expense' && <CategoryShareLegend />}
        {items.length === 0 ? (
          <Card className="p-5 text-center">
            <p className="text-sm font-medium text-slate-900 dark:text-white">
              {kind === 'investment' ? 'Nenhuma categoria de investimento ainda' : 'Nenhuma categoria de despesa ainda'}
            </p>
            <p className="mt-1 text-xs text-slate-500">
              {kind === 'investment'
                ? 'Crie uma abaixo (ex.: Reserva, Aposentadoria) para separar quanto da receita vai para investir.'
                : 'Crie a primeira abaixo ou adicione as categorias padrão no fim da página.'}
            </p>
          </Card>
        ) : (
          sortable(true, <ul className="grid auto-rows-fr items-stretch gap-3 md:grid-cols-2 xl:grid-cols-3">{rows}</ul>)
        )}
        {orderError && <p role="alert" className="text-xs text-red-600 dark:text-red-400">{orderError}</p>}
        <Card className="p-4">
          <AddCategory kind={kind} scope={scope} spaceId={spaceId} />
        </Card>
        <CategoryDetailDialog categoryId={openId} open={openId != null} onOpenChange={(open) => !open && setOpenId(null)} />
      </section>
    );
  }

  return (
    <Card className="min-w-0">
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {items.length === 0 ? (
          <p className="py-2 text-sm text-slate-500">Nenhuma categoria ainda.</p>
        ) : (
          sortable(false, <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">{rows}</ul>)
        )}
        {orderError && <p role="alert" className="pt-2 text-xs text-red-600 dark:text-red-400">{orderError}</p>}
        <AddCategory kind={kind} scope={scope} spaceId={spaceId} />
        <CategoryDetailDialog categoryId={openId} open={openId != null} onOpenChange={(open) => !open && setOpenId(null)} />
      </CardContent>
    </Card>
  );
}

function CategoriasContent() {
  const { spaces, businesses } = useActiveSpaces();
  const [pickedSpaceId, setPickedSpaceId] = useState<string | undefined>(undefined);
  const space = useEffectiveSpace(pickedSpaceId);
  const activeScope: FinanceScope = space?.kind ?? 'personal';
  const { selectedMonthId } = useMonthStore();
  const { data: months } = useMonths();
  const isMonthOpen = useIsMonthEditable(months?.find((m) => m.id === selectedMonthId));
  const { data, isPending } = useCategories({ spaceId: space?.id, includeArchived: true, enabled: !!space });
  const { data: budgets } = useQuery({
    queryKey: ['budgets', selectedMonthId, space?.id ?? 'all'],
    queryFn: () => api.get<MonthBudget[]>(`/months/${selectedMonthId}/budgets?spaceId=${space!.id}`),
    enabled: !!selectedMonthId && !!space,
  });
  const { data: incomePlan } = useIncomePlan(selectedMonthId, space?.id);
  const { data: planIncome } = usePlanIncome(selectedMonthId, space?.id);
  const [incomeOpen, setIncomeOpen] = useState(false);
  const [planIncomeOpen, setPlanIncomeOpen] = useState(false);
  const addDefaults = useAddDefaultCategories();
  const update = useUpdateCategory();
  const searchParams = useSearchParams();
  const view: 'mes' | 'orcamento' = searchParams.get('visao') === 'orcamento' ? 'orcamento' : 'mes';
  const setView = (next: 'mes' | 'orcamento') => {
    const url = new URL(window.location.href);
    if (next === 'orcamento') url.searchParams.set('visao', 'orcamento');
    else url.searchParams.delete('visao');
    window.history.replaceState(null, '', url);
  };
  const planView = view === 'orcamento';
  const [showArchived, setShowArchived] = useState(false);
  const [defaultsMessage, setDefaultsMessage] = useState<string | null>(null);
  const budgetById = new Map((budgets ?? []).map((b) => [b.templateId, b]));
  const expenseBudgets = (budgets ?? []).filter((b) => b.kind !== 'investment');
  const withLimit = expenseBudgets.filter((b) => b.hasLimit !== false);
  const totalLimit = withLimit.reduce((sum, b) => sum + b.limit, 0);
  const totalSpent = withLimit.reduce((sum, b) => sum + b.spent, 0);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const selectedMonth = months?.find((m) => m.id === selectedMonthId);
  const monthTitle = selectedMonth ? formatMonthTitle(selectedMonth.year, selectedMonth.month) : '';

  const active = (data ?? []).filter((c) => !c.archived);
  const colorOf = (id: string) => categoryColorFromId(id);
  const expenseCategories = active.filter((c) => c.kind === 'expense');
  const planBudgeted = expenseCategories.reduce((sum, c) => sum + c.defaultLimit, 0);
  const investmentCategories = active.filter((c) => c.kind === 'investment');
  const planInvested = investmentCategories.reduce((sum, c) => sum + c.defaultLimit, 0);
  const sortedInvestments = sortCategories(investmentCategories);
  const planLimits = [...expenseCategories, ...investmentCategories]
    .filter((c) => c.defaultLimit > 0)
    .map((c) => ({ id: c.id, name: c.name, value: c.defaultLimit, color: colorOf(c.id) }));
  const sortedExpenses = sortCategories(expenseCategories);
  const sortedIncomes = sortCategories(active.filter((c) => c.kind === 'income'));
  const donutRows = expenseCategories.map((c) => ({
    id: c.id,
    name: c.name,
    value: budgetById.get(c.id)?.spent ?? 0,
    color: colorOf(c.id),
  }));
  const archived = (data ?? []).filter((c) => c.archived);
  const limitLabel = activeScope === 'business' ? 'Limite de gasto' : 'Orçamento';

  const handleDefaults = async () => {
    setDefaultsMessage(null);
    try {
      const result = await addDefaults.mutateAsync(space ? { spaceId: space.id } : { scope: activeScope });
      setDefaultsMessage(
        result.created > 0
          ? `${result.created} categoria${result.created === 1 ? '' : 's'} padrão adicionada${result.created === 1 ? '' : 's'}.`
          : 'Você já tem todas as categorias padrão.',
      );
    } catch (err) {
      setDefaultsMessage(errorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categorias"
        description={planView ? 'Seu orçamento padrão, repetido todo mês.' : 'Quanto cada categoria já consumiu do limite do mês.'}
        actions={
          businesses.length > 0 && space ? (
            <Select value={space.id} onValueChange={setPickedSpaceId}>
              <SelectTrigger aria-label="Espaço" className="w-full sm:w-56">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {spaces.map((sp) => (
                  <SelectItem key={sp.id} value={sp.id}>
                    {sp.kind === 'personal' ? `${sp.name} (PF)` : sp.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          ) : null
        }
      />

      <div role="tablist" aria-label="Visão das categorias" className="flex w-full rounded-xl bg-slate-200/60 p-0.5 sm:w-72 dark:bg-white/10">
        {(
          [
            ['mes', 'Mês atual'],
            ['orcamento', 'Orçamento'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={view === key}
            onClick={() => setView(key)}
            className={cn(
              'min-h-9 flex-1 rounded-[10px] text-sm font-semibold transition-colors',
              view === key
                ? 'bg-white text-slate-900 shadow-sm dark:bg-white/15 dark:text-white'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200',
            )}
          >
            {label}
          </button>
        ))}
      </div>

      {isPending ? (
        <CategoriesPageSkeleton />
      ) : (
        <>
          {planView ? (
            <div className="space-y-6">
              <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:items-stretch lg:gap-6">
                <DefaultBudgetSummary
                  className="h-full"
                  income={planIncome?.income ?? 0}
                  budgeted={planBudgeted}
                  invested={planInvested}
                  onEditIncome={() => setPlanIncomeOpen(true)}
                />
                {planIncome && (
                  <IncomeBudgetCard
                    plan={planIncomeChart(planIncome, planBudgeted + planInvested)}
                    monthTitle={monthTitle}
                    onConfigure={() => setPlanIncomeOpen(true)}
                    hideSpent
                    limits={planLimits}
                  />
                )}
              </div>
              <section className="min-w-0 space-y-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Despesas <span className="text-sm font-normal text-slate-400">· {sortedExpenses.length}</span>
                </h2>
                {sortedExpenses.length > 0 ? (
                  <>
                    <DefaultBudgetGrid
                      items={sortedExpenses}
                      income={planIncome?.income ?? 0}
                      colorOf={colorOf}
                      budgets={budgetById}
                      monthId={selectedMonthId ?? undefined}
                      isMonthOpen={!!isMonthOpen}
                    />
                  </>
                ) : (
                  <Card className="p-5 text-center">
                    <p className="text-sm font-medium text-slate-900 dark:text-white">Nenhuma categoria de despesa ainda</p>
                    <p className="mt-1 text-xs text-slate-500">Crie a primeira na visão “Mês atual” ou adicione as categorias padrão no fim da página.</p>
                  </Card>
                )}
              </section>
              <section className="min-w-0 space-y-3">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  Investimentos <span className="text-sm font-normal text-slate-400">· {sortedInvestments.length}</span>
                </h2>
                {sortedInvestments.length > 0 ? (
                  <DefaultBudgetGrid
                    items={sortedInvestments}
                    income={planIncome?.income ?? 0}
                    colorOf={colorOf}
                    budgets={budgetById}
                    monthId={selectedMonthId ?? undefined}
                    isMonthOpen={!!isMonthOpen}
                  />
                ) : (
                  <Card className="p-5 text-center">
                    <p className="text-sm font-medium text-slate-900 dark:text-white">Nenhuma categoria de investimento ainda</p>
                    <p className="mt-1 text-xs text-slate-500">Crie uma na visão “Mês atual” ou adicione as categorias padrão no fim da página.</p>
                  </Card>
                )}
              </section>
            </div>
          ) : (
          <>
          {incomePlan && (
            <DefaultBudgetSummary
              income={incomePlan.income}
              budgeted={incomePlan.budgeted}
              invested={incomePlan.investmentBudgeted ?? 0}
              onEditIncome={() => setIncomeOpen(true)}
            />
          )}
          <div className="grid min-w-0 gap-4 lg:grid-cols-2 lg:items-stretch lg:gap-6">
            {incomePlan && (
              <IncomeBudgetCard
                plan={incomePlan}
                monthTitle={monthTitle}
                onConfigure={() => setIncomeOpen(true)}
                limits={(budgets ?? [])
                  .filter((b) => b.hasLimit !== false && b.limit > 0)
                  .map((b) => ({ id: b.templateId, name: b.name, value: b.limit, color: colorOf(b.templateId) }))}
              />
            )}

            <SpendingOverview
              rows={donutRows}
              totalLimit={totalLimit}
              limitedSpent={totalSpent}
              monthTitle={monthTitle}
              onSuggest={() => setSuggestOpen(true)}
            />
          </div>

          <div className="grid min-w-0 gap-6">
            <CategoryGroup
              title="Despesas"
              kind="expense"
              scope={activeScope}
              spaceId={space?.id}
              items={sortedExpenses}
              limitLabel={limitLabel}
              budgets={budgetById}
              monthId={selectedMonthId ?? undefined}
              isMonthOpen={!!isMonthOpen}
              colorOf={colorOf}
              spendTotal={donutRows.reduce((sum, row) => sum + row.value, 0)}
              income={incomePlan?.income ?? 0}
            />
            <CategoryGroup
              title="Investimentos"
              kind="investment"
              scope={activeScope}
              spaceId={space?.id}
              items={sortedInvestments}
              limitLabel="Para investir"
              budgets={budgetById}
              monthId={selectedMonthId ?? undefined}
              isMonthOpen={!!isMonthOpen}
              colorOf={colorOf}
              income={incomePlan?.income ?? 0}
            />
            <CategoryGroup
              title="Receitas"
              kind="income"
              scope={activeScope}
              spaceId={space?.id}
              items={sortedIncomes}
              limitLabel={limitLabel}
              budgets={budgetById}
              monthId={selectedMonthId ?? undefined}
              isMonthOpen={!!isMonthOpen}
              colorOf={colorOf}
            />
          </div>
          </>
          )}

          <div className="flex flex-col gap-2 rounded-2xl border border-dashed border-slate-200 p-4 sm:flex-row sm:items-center sm:justify-between dark:border-white/[0.1]">
            <div>
              <p className="text-sm font-medium text-slate-900 dark:text-white">Categorias padrão {activeScope === 'business' ? `da empresa${space ? ` ${space.name}` : ''}` : 'pessoais'}</p>
              <p className="text-xs text-slate-500">
                Adiciona só as que faltam. {defaultsMessage && <span className="text-brand-600 dark:text-brand-300">{defaultsMessage}</span>}
              </p>
            </div>
            <Button variant="outline" size="sm" onClick={handleDefaults} disabled={addDefaults.isPending}>
              {addDefaults.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
              Adicionar categorias padrão
            </Button>
          </div>

          {archived.length > 0 && (
            <div>
              <button
                type="button"
                onClick={() => setShowArchived((v) => !v)}
                className="flex items-center gap-1 text-sm font-medium text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
                aria-expanded={showArchived}
              >
                <ChevronDown className={cn('h-4 w-4 transition-transform', showArchived && 'rotate-180')} />
                Arquivadas ({archived.length})
              </button>
              {showArchived && (
                <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200 px-4 dark:divide-white/[0.06] dark:border-white/[0.08]">
                  {archived.map((c) => (
                    <li key={c.id} className="flex items-center justify-between gap-2 py-2.5">
                      <span className="text-sm text-slate-600 dark:text-slate-400">
                        {c.name} <span className="text-xs">· {c.kind === 'income' ? 'receita' : c.kind === 'investment' ? 'investimento' : 'despesa'}</span>
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => update.mutate({ id: c.id, archived: false })}
                        disabled={update.isPending}
                      >
                        <ArchiveRestore className="h-4 w-4" /> Reativar
                      </Button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}

      {space && (
        <IncomeSourcesDialog open={incomeOpen} onOpenChange={setIncomeOpen} plan={incomePlan} spaceId={space.id} />
      )}

      {space && (
        <IncomeSourcesDialog open={planIncomeOpen} onOpenChange={setPlanIncomeOpen} plan={planIncome} spaceId={space.id} variant="plan" />
      )}

      {space && (
        <BudgetSuggestionDialog
          open={suggestOpen}
          onOpenChange={setSuggestOpen}
          monthId={selectedMonthId}
          spaceId={space.id}
          isMonthOpen={!!isMonthOpen}
          monthTitle={monthTitle}
        />
      )}
    </div>
  );
}

export default function CategoriasPage() {
  return (
    <Suspense fallback={null}>
      <CategoriasContent />
    </Suspense>
  );
}
