'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import { useMonthStore, useMonths } from '@/hooks/use-month';
import { useReorder } from '@/hooks/use-reorder';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormCurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ItemActions } from '@/components/despesas/item-actions';
import { SortableList } from '@/components/despesas/sortable-list';
import { formatCurrency } from '@/lib/utils';
import type { IncomeEntry } from '@/types';
import { Plus } from 'lucide-react';
import { ExpenseCardLayout } from '@/components/despesas/expense-card-layout';
import { EntryExtrasFields, entryExtrasFormShape, extrasFormValues } from '@/components/finance/entry-extras-fields';
import { CategorySelect } from '@/components/finance/category-select';
import { EntryExtrasMeta } from '@/components/finance/entry-extras-meta';

const schema = z.object({
  name: z.string().min(1, 'Nome obrigatório'),
  amount: z.number().positive('Valor deve ser positivo'),
  carryForward: z.boolean(),
  categoryId: z.string().nullable().optional(),
  ...entryExtrasFormShape,
});

type IncomeFormValues = z.infer<typeof schema>;

function IncomeForm({
  form,
  onSubmit,
  submitLabel,
}: {
  form: UseFormReturn<IncomeFormValues>;
  onSubmit: (data: IncomeFormValues) => Promise<void>;
  submitLabel: string;
}) {
  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-2">
        <Label>Nome</Label>
        <Input placeholder="Ex: Salário" {...form.register('name')} />
      </div>
      <div className="space-y-2">
        <Label>Valor</Label>
        <FormCurrencyInput control={form.control} name="amount" placeholder="0,00" />
      </div>
      <CategorySelect
        kind="income"
        scope={form.watch('scope') ?? 'personal'}
                  spaceId={form.watch('spaceId')}
        value={form.watch('categoryId')}
        onChange={(v) => form.setValue('categoryId', v)}
      />
      <div className="flex items-center gap-2">
        <Checkbox
          id="carryForward"
          checked={form.watch('carryForward')}
          onCheckedChange={(v) => form.setValue('carryForward', !!v)}
        />
        <Label htmlFor="carryForward">Repetir todo mês</Label>
      </div>
      <EntryExtrasFields form={form} recurring={form.watch('carryForward')} />
      <Button type="submit" className="w-full">
        {submitLabel}
      </Button>
    </form>
  );
}

export default function ReceitasPage() {
  const { selectedMonthId } = useMonthStore();
  const { data: months } = useMonths();
  const selectedMonth = months?.find((m) => m.id === selectedMonthId);
  const isMonthOpen = selectedMonth?.status === 'open';
  const [open, setOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<IncomeEntry | null>(null);
  const queryClient = useQueryClient();
  const reorder = useReorder();

  const { data: incomes, isLoading } = useQuery({
    queryKey: ['incomes', selectedMonthId],
    queryFn: () => api.get<IncomeEntry[]>(`/months/${selectedMonthId}/incomes`),
    enabled: !!selectedMonthId,
  });

  const form = useForm<IncomeFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', amount: 0, carryForward: false },
  });

  const editForm = useForm<IncomeFormValues>({
    resolver: zodResolver(schema),
    defaultValues: { name: '', amount: 0, carryForward: false },
  });

  const totalIncome = incomes?.reduce((sum, i) => sum + Number(i.amount), 0) ?? 0;

  const invalidate = async () => {
    await queryClient.invalidateQueries({ queryKey: ['incomes', selectedMonthId] });
    await queryClient.invalidateQueries({ queryKey: ['months'] });
  };

  const openEdit = (income: IncomeEntry) => {
    editForm.reset({
      name: income.name,
      amount: Number(income.amount),
      carryForward: income.carryForward,
      categoryId: income.categoryId ?? null,
      ...extrasFormValues(income),
    });
    setEditTarget(income);
  };

  const remove = async (id: string) => {
    await api.delete(`/months/${selectedMonthId}/incomes/${id}`);
    await invalidate();
  };

  if (!selectedMonthId || isLoading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-emerald-600 border-t-transparent" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">Receitas</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Total do mês{' '}
            <span className="font-semibold text-slate-900 dark:text-white">{formatCurrency(totalIncome)}</span>
          </p>
        </div>
        <Dialog open={open} onOpenChange={setOpen}>
          {isMonthOpen && (
            <DialogTrigger asChild>
              <Button className="h-11 w-full font-semibold sm:w-auto">
                <Plus className="h-4 w-4" />
                Nova receita
              </Button>
            </DialogTrigger>
          )}
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Nova receita</DialogTitle>
            </DialogHeader>
            <IncomeForm
              form={form}
              submitLabel="Salvar"
              onSubmit={async (data) => {
                await api.post(`/months/${selectedMonthId}/incomes`, data);
                await invalidate();
                form.reset();
                setOpen(false);
              }}
            />
          </DialogContent>
        </Dialog>
      </div>

      {incomes?.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-200 px-6 py-10 text-center dark:border-white/[0.08]">
          <p className="text-sm text-slate-500 dark:text-slate-400">Nenhuma receita neste mês.</p>
          {isMonthOpen && (
            <Button variant="outline" className="mt-5 h-11" onClick={() => setOpen(true)}>
              <Plus className="h-4 w-4" />
              Adicionar receita
            </Button>
          )}
        </div>
      ) : incomes ? (
        <SortableList
          items={incomes}
          sortable={!!isMonthOpen}
          onReorder={(items) =>
            reorder(['incomes', selectedMonthId], `/months/${selectedMonthId}/incomes/reorder`, items)
          }
        >
          {(income, dragHandle) => (
            <ExpenseCardLayout
              key={income.id}
              dragHandle={dragHandle}
              title={income.name}
              meta={
                <>
                  {income.category?.name}
                  {income.carryForward && <span>{income.category ? ' · ' : ''}Repete</span>}
                  <EntryExtrasMeta entry={income} recurring={income.carryForward} />
                </>
              }
              amount={
                <span className="text-slate-900 dark:text-white">
                  {formatCurrency(Number(income.amount))}
                </span>
              }
              actions={
                <ItemActions
                  readOnly={!isMonthOpen}
                  onEdit={() => openEdit(income)}
                  onDelete={() => remove(income.id)}
                />
              }
            />
          )}
        </SortableList>
      ) : null}

      {/* Dialog de edição */}
      <Dialog open={!!editTarget} onOpenChange={(isOpen) => !isOpen && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar receita</DialogTitle>
          </DialogHeader>
          {editTarget && (
            <IncomeForm
              form={editForm}
              submitLabel="Salvar"
              onSubmit={async (data) => {
                await api.patch(`/months/${selectedMonthId}/incomes/${editTarget.id}`, data);
                await invalidate();
                setEditTarget(null);
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
