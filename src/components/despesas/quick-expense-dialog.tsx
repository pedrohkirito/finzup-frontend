'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import { invalidateQueriesLater } from '@/lib/optimistic-cache';
import { useMonthStore, useMonths } from '@/hooks/use-month';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormCurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { PaymentMethodField } from '@/components/payment-methods/payment-method-field';
import { CategorySelect } from '@/components/finance/category-select';
import { EntryExtrasFields, entryExtrasFormShape } from '@/components/finance/entry-extras-fields';
import type { PaymentMethod } from '@/types';

const expenseSchema = z.object({
  name: z.string().min(1),
  amount: z.coerce.number().positive(),
  paymentMethodId: z.string().optional(),
  budgetTemplateId: z.string().uuid().optional().nullable(),
  ...entryExtrasFormShape,
});

type QuickAddContextValue = { openQuickExpense: () => void };

const QuickAddContext = createContext<QuickAddContextValue | null>(null);

export function useQuickAdd() {
  const ctx = useContext(QuickAddContext);
  if (!ctx) throw new Error('useQuickAdd must be used within QuickAddProvider');
  return ctx;
}

/**
 * Formulário de "Nova despesa avulsa" aberto de qualquer tela (botão "+" da barra inferior no celular).
 * Grava no mês selecionado no topo.
 */
export function QuickAddProvider({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const openQuickExpense = useCallback(() => setOpen(true), []);
  const value = useMemo(() => ({ openQuickExpense }), [openQuickExpense]);

  return (
    <QuickAddContext.Provider value={value}>
      {children}
      <QuickExpenseDialog open={open} onOpenChange={setOpen} />
    </QuickAddContext.Provider>
  );
}

function QuickExpenseDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { selectedMonthId } = useMonthStore();
  const { data: months } = useMonths();
  const queryClient = useQueryClient();
  const month = months?.find((item) => item.id === selectedMonthId);
  const isMonthOpen = month?.status === 'open';

  const { data: methods } = useQuery({
    queryKey: ['payment-methods'],
    queryFn: () => api.get<PaymentMethod[]>('/payment-methods'),
    enabled: open,
  });
  const defaultMethod = methods?.find((m) => m.isDefault)?.id;
  const form = useForm({ resolver: zodResolver(expenseSchema) });

  const submit = form.handleSubmit(async (data) => {
    await api.post(`/months/${selectedMonthId}/expenses`, {
      ...data,
      paymentMethodId: data.paymentMethodId || defaultMethod,
      budgetTemplateId: data.budgetTemplateId ?? null,
    });
    invalidateQueriesLater(queryClient, [['months'], ['summary'], ['expenses'], ['cash-flow'], ['reports'], ['bank-accounts']]);
    form.reset();
    onOpenChange(false);
  });

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova despesa avulsa</DialogTitle>
        </DialogHeader>
        {!month ? (
          <p className="text-sm text-slate-500">Carregando o mês…</p>
        ) : !isMonthOpen ? (
          <div className="space-y-3 text-sm text-slate-500">
            <p>Este mês está fechado. Reabra o mês no Resumo (menu ⋯) ou escolha outro mês no topo para lançar.</p>
            <Button variant="outline" className="w-full" onClick={() => onOpenChange(false)}>
              Entendi
            </Button>
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-4">
            <div className="space-y-2">
              <Label>Nome</Label>
              <Input {...form.register('name')} />
            </div>
            <div className="space-y-2">
              <Label>Valor</Label>
              <FormCurrencyInput control={form.control} name="amount" placeholder="0,00" />
            </div>
            <PaymentMethodField
              methods={methods ?? []}
              value={form.watch('paymentMethodId') || defaultMethod}
              onChange={(v) => form.setValue('paymentMethodId', v)}
            />
            <CategorySelect
              kind="expense"
              scope={form.watch('scope') ?? 'personal'}
              spaceId={form.watch('spaceId')}
              value={form.watch('budgetTemplateId')}
              onChange={(v) => form.setValue('budgetTemplateId', v)}
            />
            <EntryExtrasFields form={form} />
            <Button type="submit" className="w-full" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? 'Salvando…' : 'Salvar'}
            </Button>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
