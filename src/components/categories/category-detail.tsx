'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { ArrowLeft, ChevronRight, Loader2 } from 'lucide-react';
import { CategoryBudgetCard } from '@/components/categories/category-budget-card';
import { CategoryIcon } from '@/components/categories/category-icon';
import { OneOffExpenseForm, oneOffExpenseSchema, type OneOffExpenseInput, type OneOffExpenseValues } from '@/components/despesas/one-off-expense-form';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useMonths, useMonthStore } from '@/hooks/use-month';
import { ApiError, api } from '@/lib/api';
import { categoryColorFromId } from '@/lib/category-visuals';
import { CATEGORY_RELATED_KEYS } from '@/hooks/use-categories';
import { invalidateQueriesLater } from '@/lib/optimistic-cache';
import { cn, formatCurrency, formatMonthTitle } from '@/lib/utils';
import type { CategoryEntry, CategoryEntryKind, CategoryMonthDetail, ExpenseEntry, PaymentMethod } from '@/types';

const KIND_LABEL: Record<CategoryEntryKind, string> = {
  expense: 'Despesa',
  installment: 'Parcela',
  subscription: 'Assinatura',
  donation: 'Doação',
  income: 'Receita',
};

function entryHref(entry: CategoryEntry): string | null {
  switch (entry.kind) {
    case 'donation':
      return '/dashboard/doacoes';
    case 'income':
      return '/dashboard/receitas';
    case 'installment':
      return '/dashboard/despesas?tipo=parcelamentos';
    case 'subscription':
      return '/dashboard/despesas?tipo=assinaturas';
    case 'expense':
      return entry.expenseType === 'fixed' ? '/dashboard/despesas?tipo=fixas' : null;
    default:
      return '/dashboard/despesas';
  }
}

function formatEntryDay(day: number | null | undefined) {
  if (!day) return 'Sem data';
  return `Dia ${day}`;
}

function HistoryBars({ history, isIncome }: { history: CategoryMonthDetail['history']; isIncome: boolean }) {
  const previous = history.slice(0, -1);
  if (previous.length === 0) return null;
  const max = Math.max(...history.map((h) => Math.max(h.spent, h.limit)), 1);
  return (
    <section>
      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Últimos meses</h2>
      <ul className="mt-3 space-y-3">
        {history.map((point, index) => {
          const current = index === history.length - 1;
          const width = Math.min(100, (point.spent / max) * 100);
          return (
            <li key={point.monthId}>
              <div className="flex items-baseline justify-between gap-2 text-xs">
                <span className={cn('font-medium', current ? 'text-slate-900 dark:text-white' : 'text-slate-500 dark:text-slate-400')}>
                  {point.label}
                  {current ? ' · este mês' : ''}
                </span>
                <span className="tabular-nums text-slate-700 dark:text-slate-200">{formatCurrency(point.spent)}</span>
              </div>
              <div className="mt-1 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
                <div
                  className={cn('h-full rounded-full', isIncome ? 'bg-brand-green-500' : 'bg-brand-500')}
                  style={{ width: `${width}%` }}
                />
              </div>
              {!isIncome && point.limit > 0 && (
                <p className="mt-0.5 text-[11px] tabular-nums text-slate-400">limite {formatCurrency(point.limit)}</p>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function EntryRow({
  entry,
  onOpen,
}: {
  entry: CategoryEntry;
  onOpen: (entry: CategoryEntry) => void;
}) {
  const canEditHere = entry.kind === 'expense' && entry.expenseType !== 'fixed';
  const href = canEditHere ? undefined : entryHref(entry);
  const meta = [
    formatEntryDay(entry.day),
    entry.kind && entry.kind !== 'expense' ? KIND_LABEL[entry.kind] : entry.expenseType === 'fixed' ? 'Fixa' : null,
    entry.paymentMethod?.name,
    entry.bankAccount?.name,
  ]
    .filter(Boolean)
    .join(' · ');

  const content = (
    <>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-900 dark:text-white">{entry.name}</p>
        <p className="mt-0.5 truncate text-xs text-slate-500 dark:text-slate-400">{meta}</p>
      </div>
      <span className="shrink-0 text-sm font-semibold tabular-nums text-slate-900 dark:text-white">
        {formatCurrency(entry.amount)}
      </span>
      <ChevronRight className="h-4 w-4 shrink-0 text-slate-300 dark:text-slate-600" />
    </>
  );

  const classes =
    '-mx-2 flex min-h-14 items-center gap-3 rounded-xl px-2 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.06]';

  if (href) {
    return (
      <li>
        <Link href={href} className={classes}>
          {content}
        </Link>
      </li>
    );
  }

  return (
    <li>
      <button type="button" onClick={() => onOpen(entry)} className={cn(classes, 'w-full')}>
        {content}
      </button>
    </li>
  );
}

function ExpenseEditDialog({
  open,
  onOpenChange,
  monthId,
  categoryId,
  entry,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  monthId: string;
  categoryId: string;
  entry: CategoryEntry;
}) {
  const queryClient = useQueryClient();
  const { data: methods } = useQuery({
    queryKey: ['payment-methods'],
    queryFn: () => api.get<PaymentMethod[]>('/payment-methods'),
    enabled: open,
  });
  const { data: expenses } = useQuery({
    queryKey: ['expenses', monthId, 'one_off'],
    queryFn: () => api.get<ExpenseEntry[]>(`/months/${monthId}/expenses?type=one_off`),
    enabled: open,
  });
  const full = expenses?.find((e) => e.id === entry.id);
  const form = useForm<OneOffExpenseInput, unknown, OneOffExpenseValues>({
    resolver: zodResolver(oneOffExpenseSchema),
    values: {
      name: full?.name ?? entry.name,
      amount: Number(full?.amount ?? entry.amount),
      paymentMethodId: full?.paymentMethodId ?? entry.paymentMethod?.id ?? undefined,
      budgetTemplateId: full?.budgetTemplateId ?? categoryId,
      day: full?.day ?? entry.day ?? undefined,
      spaceId: full?.spaceId,
      bankAccountId: full?.bankAccountId ?? entry.bankAccount?.id ?? undefined,
    },
  });
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const save = async (data: OneOffExpenseValues) => {
    setError(null);
    setSubmitting(true);
    try {
      await api.patch(`/months/${monthId}/expenses/${entry.id}`, data);
      invalidateQueriesLater(queryClient, [...CATEGORY_RELATED_KEYS, ['expenses']]);
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Editar despesa</DialogTitle>
        </DialogHeader>
        {!methods ? (
          <div className="flex h-32 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
          </div>
        ) : (
          <>
            <OneOffExpenseForm
              form={form}
              methods={methods}
              onSubmit={save}
              submitLabel="Salvar"
              submitting={submitting}
              suggest={false}
            />
            {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

export function CategoryDetail({ categoryId }: { categoryId: string }) {
  const { selectedMonthId } = useMonthStore();
  const { data: months } = useMonths();
  const selectedMonth = months?.find((m) => m.id === selectedMonthId);
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ['category-detail', selectedMonthId, categoryId],
    queryFn: () => api.get<CategoryMonthDetail>(`/months/${selectedMonthId}/budgets/${categoryId}`),
    enabled: !!selectedMonthId && !!categoryId,
  });
  const [editing, setEditing] = useState<CategoryEntry | null>(null);
  const color = categoryColorFromId(categoryId);
  const isIncome = data?.kind === 'income';

  if (isPending || !selectedMonthId) {
    return (
      <div className="flex h-40 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-3 py-10 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">Não encontrei essa categoria neste mês.</p>
        <div className="flex justify-center gap-2">
          <Button variant="outline" onClick={() => void refetch()}>
            Tentar de novo
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/dashboard/categorias">Voltar</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/categorias"
          className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Categorias
        </Link>
        <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">{data.name}</h1>
        {selectedMonth && (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{formatMonthTitle(selectedMonth.year, selectedMonth.month)}</p>
        )}
      </div>

      {isIncome ? (
        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/70 bg-white p-4 dark:border-white/10 dark:bg-white/[0.05]">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
            style={{ backgroundColor: `${color}22`, color }}
            aria-hidden
          >
            <CategoryIcon name={data.name} className="h-6 w-6" />
          </span>
          <div>
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Recebido no mês</p>
            <p className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{formatCurrency(data.spent)}</p>
          </div>
        </div>
      ) : (
        <CategoryBudgetCard name={data.name} spent={data.spent} limit={data.limit} color={color} />
      )}

      <HistoryBars history={data.history} isIncome={isIncome} />

      <section>
        <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
          {isIncome ? 'Receitas' : 'Lançamentos'} <span className="font-normal text-slate-400">· {data.entries.length}</span>
        </h2>
        {data.entries.length === 0 ? (
          <p className="mt-3 rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
            Nenhum lançamento nesta categoria neste mês.
          </p>
        ) : (
          <ul className="mt-2 divide-y divide-slate-100 dark:divide-white/[0.06]">{data.entries.map((entry) => (
            <EntryRow key={entry.id} entry={entry} onOpen={setEditing} />
          ))}</ul>
        )}
      </section>

      {editing && (
        <ExpenseEditDialog
          open={!!editing}
          onOpenChange={(open) => !open && setEditing(null)}
          monthId={selectedMonthId}
          categoryId={categoryId}
          entry={editing}
        />
      )}
    </div>
  );
}
