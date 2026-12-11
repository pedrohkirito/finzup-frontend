'use client';

import { useState } from 'react';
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
import { PaymentMethodField } from '@/components/payment-methods/payment-method-field';
import { ItemActions } from '@/components/despesas/item-actions';
import { ExpenseCardLayout } from '@/components/despesas/expense-card-layout';
import { CategoryChip, DatedEntryList, EmptyEntries, SignedAmount } from '@/components/finance/dated-entry-list';
import { formatCurrency } from '@/lib/utils';
import type { DonationEntry, PaymentMethod } from '@/types';
import { Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { CategorySelect } from '@/components/finance/category-select';
import { EntryExtrasFields, entryExtrasFormShape, extrasFormValues } from '@/components/finance/entry-extras-fields';
import { EntryExtrasMeta } from '@/components/finance/entry-extras-meta';
import { EntriesPageSkeleton } from '@/components/layout/page-skeletons';

const entrySchema = z.object({
  name: z.string().min(1),
  amount: z.number().positive(),
  paymentMethodId: z.string().optional(),
  budgetTemplateId: z.string().uuid().optional().nullable(),
  notes: z.string().optional(),
  carryForward: z.boolean(),
  ...entryExtrasFormShape,
});

type EntryFormValues = z.infer<typeof entrySchema>;

function DonationForm({
  form,
  paymentMethods,
  onSubmit,
  submitLabel,
}: {
  form: UseFormReturn<EntryFormValues>;
  paymentMethods?: PaymentMethod[];
  onSubmit: (data: EntryFormValues) => Promise<void>;
  submitLabel: string;
}) {
  return (
    <DialogForm
      onSubmit={form.handleSubmit(onSubmit)}
      footer={<Button type="submit" className="w-full">{submitLabel}</Button>}
    >
      <div className="space-y-2">
        <Label>Instituição / destinatário</Label>
        <Input placeholder="Ex: Instituto X, Igreja Y" {...form.register('name')} />
      </div>
      <div className="space-y-2">
        <Label>Valor</Label>
        <FormCurrencyInput control={form.control} name="amount" placeholder="0,00" />
      </div>
      <PaymentMethodField
        methods={paymentMethods ?? []}
        value={form.watch('paymentMethodId') ?? ''}
        onChange={(v) => form.setValue('paymentMethodId', v)}
      />
      <div className="space-y-1">
        <CategorySelect
          kind="expense"
          scope={form.watch('scope') ?? 'personal'}
                  spaceId={form.watch('spaceId')}
          value={form.watch('budgetTemplateId')}
          onChange={(v) => form.setValue('budgetTemplateId', v)}
        />
        <p className="text-xs text-slate-500">Se a categoria tiver limite, o valor é abatido dele.</p>
      </div>
      <div className="space-y-2">
        <Label>Notas (opcional)</Label>
        <Input placeholder="Ex: Dízimo, campanha de natal" {...form.register('notes')} />
      </div>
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

export default function DoacoesPage() {
  const { selectedMonthId } = useMonthStore();
  const { data: months } = useMonths();
  const selectedMonth = months?.find((m) => m.id === selectedMonthId);
  const isMonthOpen = useIsMonthEditable(selectedMonth);
  const [open, setOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<DonationEntry | null>(null);
  // Alcance da edição de doação recorrente.
  const [applyTo, setApplyTo] = useState<ApplyTo>('this_and_next');
  const queryClient = useQueryClient();
  const reorder = useReorder();
  const listKey = ['donations', selectedMonthId] as const;
  const optimistic = useOptimisticList<DonationEntry>(listKey);

  const { data: entries, isLoading } = useQuery({
    queryKey: ['donations', selectedMonthId],
    queryFn: () => api.get<DonationEntry[]>(`/months/${selectedMonthId}/donations`),
    enabled: !!selectedMonthId,
  });

  const { data: paymentMethods } = useQuery({
    queryKey: ['payment-methods'],
    queryFn: () => api.get<PaymentMethod[]>('/payment-methods'),
  });


  const entryForm = useForm<EntryFormValues>({
    resolver: zodResolver(entrySchema),
    defaultValues: { name: '', amount: 0, carryForward: false, budgetTemplateId: null },
  });

  const editForm = useForm<EntryFormValues>({
    resolver: zodResolver(entrySchema),
    defaultValues: { name: '', amount: 0, carryForward: false, budgetTemplateId: null },
  });

  const totalDonated = entries?.reduce((sum, e) => sum + Number(e.amount), 0) ?? 0;

  if (!selectedMonthId || isLoading) {
    return <EntriesPageSkeleton />;
  }

  const openEdit = (entry: DonationEntry) => {
    editForm.reset({
      name: entry.name,
      amount: Number(entry.amount),
      paymentMethodId: entry.paymentMethodId ?? undefined,
      budgetTemplateId: entry.budgetTemplateId ?? null,
      notes: entry.notes ?? undefined,
      carryForward: entry.carryForward,
      ...extrasFormValues(entry),
    });
    setEditTarget(entry);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Doações"
        description={
          <>
            Total do mês{' '}
            <span className={`font-semibold ${financeTones.donation.amount}`}>
              {formatCurrency(totalDonated)}
            </span>
          </>
        }
        actions={
          <Dialog open={open} onOpenChange={setOpen}>
            {isMonthOpen && (
              <DialogTrigger asChild>
                <Button className="w-full sm:w-auto"><Plus className="h-4 w-4" /> Nova doação</Button>
              </DialogTrigger>
            )}
            <DialogContent>
              <DialogHeader><DialogTitle>Nova doação</DialogTitle></DialogHeader>
              <DonationForm
                form={entryForm}
                paymentMethods={paymentMethods}
                submitLabel="Salvar"
                onSubmit={async (data) => {
                  const payload = { ...data, budgetTemplateId: data.budgetTemplateId ?? null };
                  const draft: DonationEntry = {
                    id: optimistic.tempId(),
                    name: data.name,
                    amount: data.amount,
                    paymentMethodId: data.paymentMethodId ?? null,
                    budgetTemplateId: data.budgetTemplateId ?? null,
                    notes: data.notes ?? null,
                    carryForward: data.carryForward,
                    day: data.day ?? null,
                    scope: data.scope ?? 'personal',
                    spaceId: data.spaceId ?? '',
                    bankAccountId: data.bankAccountId ?? null,
                  };
                  await optimistic.add(draft, () => api.post<DonationEntry>(`/months/${selectedMonthId}/donations`, payload));
                  entryForm.reset();
                  setOpen(false);
                }}
              />
            </DialogContent>
          </Dialog>
        }
      />

      {entries?.length === 0 && (
        <EmptyEntries
          message="Nenhuma doação neste mês."
          action={
            isMonthOpen ? (
              <Button variant="outline" className="h-11" onClick={() => setOpen(true)}>
                <Plus className="h-4 w-4" />
                Adicionar doação
              </Button>
            ) : null
          }
        />
      )}
      {entries && entries.length > 0 && (
        <DatedEntryList
          items={entries}
          sortable={!!isMonthOpen}
          onReorder={(items) =>
            reorder(['donations', selectedMonthId!], `/months/${selectedMonthId}/donations/reorder`, items)
          }
        >
          {(entry) => (
            <ExpenseCardLayout
              title={entry.name}
              meta={
                <EntryExtrasMeta
                  entry={entry}
                  recurring={entry.carryForward}
                  hideDay
                  prefix={[
                    entry.paymentMethod?.name,
                    entry.carryForward ? 'Repete' : null,
                    entry.notes,
                  ]}
                />
              }
              badges={entry.budgetTemplate?.name ? <CategoryChip name={entry.budgetTemplate.name} /> : null}
              amount={<SignedAmount tone="donation" value={Number(entry.amount)} />}
              actions={
                <ItemActions
                  readOnly={!isMonthOpen}
                  onEdit={() => openEdit(entry)}
                  onDelete={() => optimistic.remove(entry.id, () => api.delete(`/months/${selectedMonthId}/donations/${entry.id}`))}
                />
              }
            />
          )}
        </DatedEntryList>
      )}

      <Dialog open={!!editTarget} onOpenChange={(open) => { if (!open) { setEditTarget(null); setApplyTo('this_and_next'); } }}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar doação</DialogTitle></DialogHeader>
          {editTarget && editTarget.carryForward && (
            <ApplyToField label="Aplicar a mudança a" value={applyTo} onChange={setApplyTo} />
          )}
          {editTarget && (
            <DonationForm
              form={editForm}
              paymentMethods={paymentMethods}
              submitLabel="Salvar alterações"
              onSubmit={async (data) => {
                const id = editTarget.id;
                const payload = { ...data, budgetTemplateId: data.budgetTemplateId ?? null };
                const scoped = !!editTarget.carryForward && applyTo !== 'this';
                await optimistic.patch(id, { ...payload, amount: data.amount }, () =>
                  api.patch<DonationEntry>(`/months/${selectedMonthId}/donations/${id}`, editTarget.carryForward ? { ...payload, applyTo } : payload),
                );
                if (scoped) void queryClient.invalidateQueries({ queryKey: ['donations'] });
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
