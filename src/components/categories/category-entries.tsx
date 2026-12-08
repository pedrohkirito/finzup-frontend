'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { receivableFormValues } from '@/lib/receivables';
import { OneOffExpenseForm, oneOffExpenseSchema, type OneOffExpenseInput, type OneOffExpenseValues } from '@/components/despesas/one-off-expense-form';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { CATEGORY_RELATED_KEYS } from '@/hooks/use-categories';
import { ApiError, api } from '@/lib/api';
import { invalidateQueriesLater } from '@/lib/optimistic-cache';
import { cn, formatCurrency } from '@/lib/utils';
import type { CategoryEntry, CategoryEntryKind, ExpenseEntry, PaymentMethod } from '@/types';
import { DialogBodySkeleton } from '@/components/layout/page-skeletons';

const KIND_LABEL: Record<CategoryEntryKind, string> = {
  expense: 'Despesa',
  installment: 'Parcela',
  subscription: 'Assinatura',
  donation: 'Doação',
  income: 'Receita',
  investment: 'Aporte',
};

function entryHref(entry: CategoryEntry): string | null {
  switch (entry.kind) {
    case 'donation':
      return '/dashboard/doacoes';
    case 'income':
      return '/dashboard/receitas';
    case 'investment':
      return '/dashboard/investimentos?tab=aportes';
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

function EntryRow({ entry, onOpen }: { entry: CategoryEntry; onOpen: (entry: CategoryEntry) => void }) {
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
    </>
  );

  const classes =
    '-mx-1 flex min-h-11 items-center gap-3 rounded-lg px-1 py-1.5 text-left transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.06]';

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
      <button type="button" onClick={() => onOpen(entry)} className={cn(classes, 'w-[calc(100%+0.5rem)]')}>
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
      ...(full ? receivableFormValues(full) : { amount: Number(entry.amount) }),
      paymentMethodId: full?.paymentMethodId ?? entry.paymentMethod?.id ?? undefined,
      budgetTemplateId: full?.budgetTemplateId ?? categoryId,
      pocketId: full?.pocket?.id ?? null,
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
      invalidateQueriesLater(queryClient, CATEGORY_RELATED_KEYS);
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
          <DialogBodySkeleton rows={4} />
        ) : (
          <>
            <OneOffExpenseForm
              form={form}
              methods={methods}
              onSubmit={save}
              submitLabel="Salvar"
              submitting={submitting}
              suggest={false}
              monthId={monthId}
            />
            {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

/** Lista compacta dos lançamentos da categoria no mês, com edição das despesas avulsas. */
export function CategoryEntries({
  entries,
  isIncome,
  monthId,
  categoryId,
}: {
  entries: CategoryEntry[];
  isIncome: boolean;
  monthId: string;
  categoryId: string;
}) {
  const [editing, setEditing] = useState<CategoryEntry | null>(null);

  return (
    <section>
      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
        {isIncome ? 'Receitas' : 'Lançamentos'}{' '}
        <span className="font-normal text-slate-400">· {entries.length}</span>
      </h2>
      {entries.length === 0 ? (
        <p className="mt-3 rounded-2xl border border-dashed border-slate-200 px-4 py-6 text-center text-sm text-slate-500 dark:border-white/10 dark:text-slate-400">
          Nenhum lançamento nesta categoria neste mês.
        </p>
      ) : (
        <ul className="mt-1 divide-y divide-slate-100 dark:divide-white/[0.06]">
          {entries.map((entry) => (
            <EntryRow key={entry.id} entry={entry} onOpen={setEditing} />
          ))}
        </ul>
      )}
      {editing && (
        <ExpenseEditDialog
          open={!!editing}
          onOpenChange={(open) => !open && setEditing(null)}
          monthId={monthId}
          categoryId={categoryId}
          entry={editing}
        />
      )}
    </section>
  );
}
