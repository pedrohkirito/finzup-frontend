'use client';

import { useEffect, useRef } from 'react';
import { z } from 'zod';
import { useWatch, type UseFormReturn } from 'react-hook-form';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormCurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { DialogForm } from '@/components/ui/dialog';
import { PaymentMethodField } from '@/components/payment-methods/payment-method-field';
import { CategorySelect } from '@/components/finance/category-select';
import { EntrySuggestionSync } from '@/components/finance/entry-suggestion-sync';
import { EntryExtrasFields, entryExtrasFormShape } from '@/components/finance/entry-extras-fields';
import { ReceivablesField } from '@/components/despesas/receivables-field';
import { PocketField } from '@/components/despesas/pocket-field';
import { pickDefaultBankAccount, useBankAccounts } from '@/hooks/use-bank-accounts';
import { useMonthStore, useMonths } from '@/hooks/use-month';
import { useEffectiveSpace } from '@/hooks/use-spaces';
import { todayInSaoPaulo } from '@/lib/today-sp';
import type { PaymentMethod } from '@/types';

export const oneOffExpenseSchema = z
  .object({
    name: z.string().min(1),
    amount: z.coerce.number().positive(),
    paymentMethodId: z.string().optional(),
    budgetTemplateId: z.string().uuid().optional().nullable(),
    /** "Pagar com a caixinha": id da caixinha (null solta). */
    pocketId: z.string().uuid().optional().nullable(),
    /** "Cobrar de alguém": com cobranças, `amount` é o total pago e a parte do usuário é o que sobra. */
    receivables: z
      .array(
        z.object({
          id: z.string().uuid().optional(),
          personName: z.string().trim().min(1, 'Informe quem deve.'),
          amount: z.coerce.number().positive('Informe quanto cobrar.'),
        }),
      )
      .optional(),
    ...entryExtrasFormShape,
  })
  .superRefine((data, ctx) => {
    const charged = (data.receivables ?? []).reduce((sum, row) => sum + row.amount, 0);
    if (charged > data.amount + 0.001) {
      ctx.addIssue({ code: 'custom', path: ['receivables'], message: 'A soma a cobrar passa do valor pago.' });
    }
  });

export type OneOffExpenseValues = z.output<typeof oneOffExpenseSchema>;
export type OneOffExpenseInput = z.input<typeof oneOffExpenseSchema>;

export function OneOffExpenseForm({
  form,
  methods,
  defaultMethod,
  onSubmit,
  submitLabel,
  submitting,
  suggest = true,
  prefill = suggest,
  monthId,
}: {
  form: UseFormReturn<OneOffExpenseInput, unknown, OneOffExpenseValues>;
  methods: PaymentMethod[];
  defaultMethod?: string;
  onSubmit: (data: OneOffExpenseValues) => Promise<void>;
  submitLabel: string;
  submitting?: boolean;
  /** Sugere categoria, forma de pagamento e conta pelo nome. Desligue na edição. */
  suggest?: boolean;
  /** Lançamento novo: já vem com a data de hoje (se o mês for o atual) e a conta padrão do espaço. Padrão: igual a `suggest`. */
  prefill?: boolean;
  /** Mês do lançamento. Padrão: o mês escolhido no topo. */
  monthId?: string | null;
}) {
  const { selectedMonthId } = useMonthStore();
  const { data: months } = useMonths();
  const month = months?.find((m) => m.id === (monthId ?? selectedMonthId));
  const [spaceId, paymentMethodId] = useWatch({ control: form.control, name: ['spaceId', 'paymentMethodId'] });
  const space = useEffectiveSpace(spaceId);
  const { data: accounts } = useBankAccounts();
  const creditSelected = methods.find((m) => m.id === (paymentMethodId || defaultMethod))?.type === 'credit';
  // Cartão de crédito sai na fatura: a conta não vem preenchida sozinha (o usuário ainda pode escolher).
  const autoAccount = prefill && !creditSelected ? pickDefaultBankAccount(accounts, space?.id) : null;

  // Data de hoje (horário de Brasília) quando o lançamento é do mês atual; em outro mês fica "Sem data", como antes.
  const isCurrentMonth = (() => {
    if (!month) return false;
    const today = todayInSaoPaulo();
    return month.year === today.year && month.month === today.month;
  })();
  useEffect(() => {
    if (!prefill || !isCurrentMonth || form.getValues('day') !== undefined) return;
    form.setValue('day', todayInSaoPaulo().day);
  }, [prefill, isCurrentMonth, form]);

  // Conta padrão: só mexe enquanto o campo ainda está no valor que veio sozinho (escolha do usuário ou da sugestão vale).
  const lastAuto = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (!prefill || accounts === undefined) return;
    const current = form.getValues('bankAccountId');
    if (current !== lastAuto.current) return;
    lastAuto.current = autoAccount;
    if (current !== autoAccount) form.setValue('bankAccountId', autoAccount);
  }, [prefill, accounts, autoAccount, form]);

  return (
    <DialogForm
      onSubmit={form.handleSubmit(onSubmit)}
      footer={
        <Button type="submit" className="w-full" disabled={submitting || form.formState.isSubmitting}>
          {submitting || form.formState.isSubmitting ? 'Salvando…' : submitLabel}
        </Button>
      }
    >
      <div className="space-y-2">
        <Label>Nome</Label>
        <Input {...form.register('name')} />
      </div>
      {suggest && (
        <EntrySuggestionSync
          form={form}
          type="expense"
          fields={{ category: 'budgetTemplateId', paymentMethod: 'paymentMethodId' }}
          methods={methods}
          presets={{ account: autoAccount }}
        />
      )}
      <div className="space-y-2">
        <Label>Valor</Label>
        <FormCurrencyInput control={form.control} name="amount" placeholder="0,00" />
      </div>
      <ReceivablesField form={form} />
      <PaymentMethodField
        methods={methods}
        value={form.watch('paymentMethodId') || defaultMethod}
        onChange={(v) => form.setValue('paymentMethodId', v)}
      />
      <PocketField form={form} creditSelected={creditSelected} />
      <CategorySelect
        kind="expense"
        scope={form.watch('scope') ?? 'personal'}
        spaceId={form.watch('spaceId')}
        value={form.watch('budgetTemplateId')}
        onChange={(v) => form.setValue('budgetTemplateId', v)}
      />
      <EntryExtrasFields form={form} layout="inline" month={month} />
    </DialogForm>
  );
}
