'use client';

import { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { api } from '@/lib/api';
import { invalidateQueriesLater } from '@/lib/optimistic-cache';
import { useMonthStore, useMonths, useIsMonthEditable } from '@/hooks/use-month';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { OneOffExpenseForm, oneOffExpenseSchema, type OneOffExpenseInput, type OneOffExpenseValues } from '@/components/despesas/one-off-expense-form';
import type { PaymentMethod } from '@/types';
import { DialogBodySkeleton } from '@/components/layout/page-skeletons';

type QuickAddContextValue = { openQuickExpense: () => void };

const QuickAddContext = createContext<QuickAddContextValue | null>(null);

export function useQuickAdd() {
  const ctx = useContext(QuickAddContext);
  if (!ctx) throw new Error('useQuickAdd must be used within QuickAddProvider');
  return ctx;
}

/**
 * Formulário de "Nova despesa avulsa" aberto de qualquer tela (botão "+" da barra inferior no celular).
 * Grava no mês selecionado no topo. Reusa o mesmo formulário da tela de Despesas.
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
  const isMonthOpen = useIsMonthEditable(month);

  const { data: methods } = useQuery({
    queryKey: ['payment-methods'],
    queryFn: () => api.get<PaymentMethod[]>('/payment-methods'),
    enabled: open,
  });
  const defaultMethod = methods?.find((m) => m.isDefault)?.id;
  const form = useForm<OneOffExpenseInput, unknown, OneOffExpenseValues>({ resolver: zodResolver(oneOffExpenseSchema) });

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) form.reset();
        onOpenChange(next);
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Nova despesa avulsa</DialogTitle>
        </DialogHeader>
        {!month ? (
          <DialogBodySkeleton rows={3} />
        ) : !isMonthOpen ? (
          <div className="space-y-3 text-sm text-slate-500">
            <p>Este mês está fechado. Use “Editar mesmo assim” no aviso do topo da tela, reabra o mês no Resumo (menu ⋯) ou escolha outro mês para lançar.</p>
            <Button variant="outline" className="w-full" onClick={() => onOpenChange(false)}>
              Entendi
            </Button>
          </div>
        ) : (
          <OneOffExpenseForm
            form={form}
            methods={methods ?? []}
            defaultMethod={defaultMethod}
            submitLabel="Salvar"
            onSubmit={async (data) => {
              await api.post(`/months/${selectedMonthId}/expenses`, {
                ...data,
                paymentMethodId: data.paymentMethodId || defaultMethod,
                budgetTemplateId: data.budgetTemplateId ?? null,
              });
              invalidateQueriesLater(queryClient, [['months'], ['summary'], ['expenses'], ['cash-flow'], ['reports'], ['bank-accounts'], ['receivables'], ['pockets']]);
              form.reset();
              onOpenChange(false);
            }}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
