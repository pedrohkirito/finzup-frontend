'use client';

import { useEffect, useState } from 'react';
import { ApplyToField, type ApplyTo } from '@/components/despesas/apply-to-field';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, type UseFormReturn } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import { useMonthStore, useMonths, useIsMonthEditable } from '@/hooks/use-month';
import { useOptimisticList } from '@/hooks/use-optimistic-list';
import { useReorder } from '@/hooks/use-reorder';
import { financeTones } from '@/lib/finance-tones';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormCurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogForm, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ItemActions } from '@/components/despesas/item-actions';
import { CategoryChip, DatedEntryList, EmptyEntries, SignedAmount } from '@/components/finance/dated-entry-list';
import { formatCurrency } from '@/lib/utils';
import type { IncomeEntry } from '@/types';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ExpenseCardLayout } from '@/components/despesas/expense-card-layout';
import { EntryExtrasFields, entryExtrasFormShape, extrasFormValues } from '@/components/finance/entry-extras-fields';
import { EntrySuggestionSync } from '@/components/finance/entry-suggestion-sync';
import { CategorySelect } from '@/components/finance/category-select';
import { EntryExtrasMeta } from '@/components/finance/entry-extras-meta';
import { EntriesPageSkeleton } from '@/components/layout/page-skeletons';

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
  suggest = false,
}: {
  form: UseFormReturn<IncomeFormValues>;
  onSubmit: (data: IncomeFormValues) => Promise<void>;
  submitLabel: string;
  /** Sugere categoria e conta pelo nome (só ao criar). */
  suggest?: boolean;
}) {
  return (
    <DialogForm
      onSubmit={form.handleSubmit(onSubmit)}
      footer={
        <Button type="submit" className="w-full">
          {submitLabel}
        </Button>
      }
    >
      <div className="space-y-2">
        <Label>Nome</Label>
        <Input placeholder="Ex: Salário" {...form.register('name')} />
      </div>
      {suggest && <EntrySuggestionSync form={form} type="income" fields={{ category: 'categoryId' }} />}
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
    </DialogForm>
  );
}

export default function ReceitasPage() {
  const { selectedMonthId } = useMonthStore();
  const { data: months } = useMonths();
  const selectedMonth = months?.find((m) => m.id === selectedMonthId);
  const isMonthOpen = useIsMonthEditable(selectedMonth);
  const [manualOpen, setManualOpen] = useState(false);
  const [launchPending, setLaunchPending] = useState(
    () => typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('novo') === 'receita',
  );
  const open = manualOpen || (launchPending && isMonthOpen);
  const setOpen = (next: boolean) => {
    setLaunchPending(false);
    setManualOpen(next);
  };
  const [editTarget, setEditTarget] = useState<IncomeEntry | null>(null);
  // Alcance da edição de receita recorrente.
  const [applyTo, setApplyTo] = useState<ApplyTo>('this_and_next');
  const queryClient = useQueryClient();
  const reorder = useReorder();
  const incomesKey = ['incomes', selectedMonthId] as const;
  const optimistic = useOptimisticList<IncomeEntry>(incomesKey);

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

  // Atalho do app instalado: "?novo=receita" abre o formulário assim que o mês estiver aberto.
  useEffect(() => {
    if (!launchPending || !isMonthOpen) return;
    const url = new URL(window.location.href);
    url.searchParams.delete('novo');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
  }, [launchPending, isMonthOpen]);

  const totalIncome = incomes?.reduce((sum, i) => sum + Number(i.amount), 0) ?? 0;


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

  const remove = (id: string) => optimistic.remove(id, () => api.delete(`/months/${selectedMonthId}/incomes/${id}`));

  if (!selectedMonthId || isLoading) {
    return <EntriesPageSkeleton />;
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho */}
      <PageHeader
        title="Receitas"
        description={
          <>
            Total do mês{' '}
            <span className={`font-semibold ${financeTones.income.amount}`}>
              {formatCurrency(totalIncome)}
            </span>
          </>
        }
        actions={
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
                suggest
                submitLabel="Salvar"
                onSubmit={async (data) => {
                  const draft = {
                    id: optimistic.tempId(),
                    name: data.name,
                    amount: data.amount,
                    carryForward: data.carryForward,
                    categoryId: data.categoryId ?? null,
                    day: data.day ?? null,
                    scope: data.scope ?? 'personal',
                    spaceId: data.spaceId ?? '',
                    bankAccountId: data.bankAccountId ?? null,
                  } as IncomeEntry;
                  await optimistic.add(draft, () => api.post<IncomeEntry>(`/months/${selectedMonthId}/incomes`, data));
                  form.reset();
                  setOpen(false);
                }}
              />
            </DialogContent>
          </Dialog>
        }
      />

      {incomes?.length === 0 ? (
        <EmptyEntries
          message="Nenhuma receita neste mês."
          action={
            isMonthOpen ? (
              <Button variant="outline" className="h-11" onClick={() => setOpen(true)}>
                <Plus className="h-4 w-4" />
                Adicionar receita
              </Button>
            ) : null
          }
        />
      ) : incomes ? (
        <DatedEntryList
          items={incomes}
          sortable={!!isMonthOpen}
          onReorder={(items) =>
            reorder(['incomes', selectedMonthId], `/months/${selectedMonthId}/incomes/reorder`, items)
          }
        >
          {(income) => (
            <ExpenseCardLayout
              title={income.name}
              meta={
                <EntryExtrasMeta
                  entry={income}
                  recurring={income.carryForward}
                  hideDay
                  prefix={[income.carryForward ? 'Repete' : null]}
                />
              }
              badges={income.category?.name ? <CategoryChip name={income.category.name} /> : null}
              amount={<SignedAmount tone="income" value={Number(income.amount)} />}
              actions={
                <ItemActions
                  readOnly={!isMonthOpen}
                  onEdit={() => openEdit(income)}
                  onDelete={() => remove(income.id)}
                />
              }
            />
          )}
        </DatedEntryList>
      ) : null}

      {/* Dialog de edição */}
      <Dialog open={!!editTarget} onOpenChange={(isOpen) => { if (!isOpen) { setEditTarget(null); setApplyTo('this_and_next'); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar receita</DialogTitle>
          </DialogHeader>
          {editTarget && editTarget.carryForward && (
            <ApplyToField label="Aplicar a mudança a" value={applyTo} onChange={setApplyTo} />
          )}
          {editTarget && (
            <IncomeForm
              form={editForm}
              submitLabel="Salvar"
              onSubmit={async (data) => {
                const id = editTarget.id;
                const scoped = editTarget.carryForward && applyTo !== 'this';
                const payload = editTarget.carryForward ? { ...data, applyTo } : data;
                await optimistic.patch(id, { ...data, amount: data.amount }, () =>
                  api.patch<IncomeEntry>(`/months/${selectedMonthId}/incomes/${id}`, payload),
                );
                // A mudança também valeu em outros meses: recarrega as listas deles.
                if (scoped) void queryClient.invalidateQueries({ queryKey: ['incomes'] });
                setEditTarget(null);
                setApplyTo('this_and_next');
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
