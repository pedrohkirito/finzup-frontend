'use client';

import { CategoryEntries } from '@/components/categories/category-entries';
import { CategoryHistoryChart } from '@/components/categories/category-history-chart';
import { CategoryIcon } from '@/components/categories/category-icon';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useCategoryMonthDetail } from '@/hooks/use-categories';
import { useMonths, useMonthStore } from '@/hooks/use-month';
import { STATUS_STYLE, budgetStatus, categoryColorFromId } from '@/lib/category-visuals';
import { cn, formatCurrency, formatMonthTitle } from '@/lib/utils';
import type { CategoryMonthDetail } from '@/types';
import { CategoryDetailSkeleton } from '@/components/layout/page-skeletons';

/** Resumo, gráfico dos últimos meses e lançamentos. Usado no modal e na página de detalhe. */
export function CategoryDetailContent({
  data,
  categoryId,
  monthId,
}: {
  data: CategoryMonthDetail;
  categoryId: string;
  monthId: string;
}) {
  const isIncome = data.kind === 'income';
  const color = categoryColorFromId(categoryId);
  const status = budgetStatus(data.spent, data.limit);
  const left = data.limit - data.spent;

  return (
    <div className="space-y-5">
      {isIncome ? (
        <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{formatCurrency(data.spent)}</p>
      ) : (
        <div>
          <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{formatCurrency(data.spent)}</p>
          {status === 'none' ? (
            <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">Sem limite neste mês</p>
          ) : (
            <p className={cn('mt-0.5 text-sm tabular-nums text-slate-500 dark:text-slate-400')}>
              de {formatCurrency(data.limit)}
              <span className={cn('font-medium', STATUS_STYLE[status].text)}>
                {' · '}
                {data.kind === 'investment'
                  ? left > 0
                    ? `faltam ${formatCurrency(left)}`
                    : 'meta do mês completa'
                  : left >= 0
                    ? `${formatCurrency(left)} disponíveis`
                    : `${formatCurrency(Math.abs(left))} acima`}
              </span>
            </p>
          )}
        </div>
      )}

      <CategoryHistoryChart history={data.history} isIncome={isIncome} color={isIncome ? '#22bd7b' : color} />

      <CategoryEntries entries={data.entries} isIncome={isIncome} monthId={monthId} categoryId={categoryId} />
    </div>
  );
}

/** Modal (folha no celular) com o essencial da categoria, aberto a partir da lista. */
export function CategoryDetailDialog({
  categoryId,
  open,
  onOpenChange,
}: {
  categoryId: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const { selectedMonthId } = useMonthStore();
  const { data: months } = useMonths();
  const selectedMonth = months?.find((m) => m.id === selectedMonthId);
  const { data, isPending, isError, refetch } = useCategoryMonthDetail(
    selectedMonthId ?? undefined,
    categoryId ?? undefined,
    open && !!categoryId,
  );
  const color = categoryId ? categoryColorFromId(categoryId) : undefined;
  const title = data?.name ?? 'Categoria';
  const monthLabel = selectedMonth ? formatMonthTitle(selectedMonth.year, selectedMonth.month) : undefined;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader className="text-left sm:text-left">
          <div className="flex items-center gap-3 pr-6">
            {color && (
              <span
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${color}22`, color }}
                aria-hidden
              >
                <CategoryIcon name={title} className="h-5 w-5" />
              </span>
            )}
            <div className="min-w-0">
              <DialogTitle className="truncate">{title}</DialogTitle>
              {monthLabel && <DialogDescription>{monthLabel}</DialogDescription>}
            </div>
          </div>
        </DialogHeader>

        {!categoryId || isPending ? (
          <CategoryDetailSkeleton />
        ) : isError || !data || !selectedMonthId ? (
          <div className="space-y-3 py-6 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-300">Não encontrei essa categoria neste mês.</p>
            <Button variant="outline" onClick={() => void refetch()}>
              Tentar de novo
            </Button>
          </div>
        ) : (
          <CategoryDetailContent data={data} categoryId={categoryId} monthId={selectedMonthId} />
        )}
      </DialogContent>
    </Dialog>
  );
}
