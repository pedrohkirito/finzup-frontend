'use client';

import { useEffect, useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormCurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogForm, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PaymentMethodField } from '@/components/payment-methods/payment-method-field';
import { useBankAccounts } from '@/hooks/use-bank-accounts';
import { remainingInstallments } from '@/components/despesas/installment-progress';
import type { InstallmentPlan, PaymentMethod } from '@/types';

const schema = z.object({
  installmentsToAnticipate: z.coerce.number().int().min(1),
  amountPaid: z.coerce.number().positive(),
  paymentDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Informe a data do pagamento'),
  paymentMethodId: z.string().uuid().optional().nullable(),
  bankAccountId: z.string().uuid().optional().nullable(),
});

function todayInSaoPaulo() {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Sao_Paulo',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function formatPaymentDate(value: string) {
  const ymd = value.slice(0, 10);
  const [year, month, day] = ymd.split('-');
  if (!year || !month || !day) return value;
  return `${day}/${month}/${year}`;
}

function nominalAmount(plan: InstallmentPlan, count: number) {
  return Math.round((Number(plan.installmentAmount) || 0) * count * 100) / 100;
}

export function AnticipateInstallmentsSection({
  plan,
  methods,
  onChanged,
}: {
  plan: InstallmentPlan;
  methods: PaymentMethod[];
  onChanged: () => void;
}) {
  const remaining = remainingInstallments(plan);
  const anticipations = plan.anticipations ?? [];
  const [open, setOpen] = useState(false);
  const { data: accounts } = useBankAccounts();

  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      installmentsToAnticipate: Math.max(remaining, 1),
      amountPaid: nominalAmount(plan, Math.max(remaining, 1)),
      paymentDate: todayInSaoPaulo(),
      paymentMethodId: plan.paymentMethodId ?? plan.paymentMethod?.id ?? null,
      bankAccountId: plan.bankAccountId ?? null,
    },
  });

  useEffect(() => {
    if (!open) return;
    const count = Math.max(remaining, 1);
    form.reset({
      installmentsToAnticipate: count,
      amountPaid: nominalAmount(plan, count),
      paymentDate: todayInSaoPaulo(),
      paymentMethodId: plan.paymentMethodId ?? plan.paymentMethod?.id ?? null,
      bankAccountId: plan.bankAccountId ?? null,
    });
  }, [open, plan, remaining, form]);

  const count = Number(form.watch('installmentsToAnticipate')) || 0;
  const paid = Number(form.watch('amountPaid')) || 0;
  const preview = useMemo(() => {
    const nominal = nominalAmount(plan, Math.min(Math.max(count, 0), remaining || count));
    const discount = Math.max(0, Math.round((nominal - paid) * 100) / 100);
    const overpaid = Math.max(0, Math.round((paid - nominal) * 100) / 100);
    return { nominal, discount, overpaid };
  }, [plan, count, paid, remaining]);

  if (remaining <= 0 && anticipations.length === 0) return null;

  return (
    <div className="space-y-2">
      {remaining > 0 && (
        <>
          <Button size="sm" variant="outline" className="h-10 w-full sm:h-9 sm:w-auto" onClick={() => setOpen(true)}>
            Antecipar parcelas
          </Button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Antecipar parcelas</DialogTitle>
              </DialogHeader>
              <DialogForm
                onSubmit={form.handleSubmit(async (data) => {
                  await api.post(`/installment-plans/${plan.id}/anticipate`, {
                    installmentsToAnticipate: data.installmentsToAnticipate,
                    amountPaid: data.amountPaid,
                    paymentDate: data.paymentDate,
                    paymentMethodId: data.paymentMethodId || null,
                    bankAccountId: data.bankAccountId || null,
                  });
                  onChanged();
                  setOpen(false);
                })}
                footer={<Button type="submit" className="w-full">Registrar antecipação</Button>}
              >
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  As últimas parcelas saem do plano e o pagamento entra como despesa avulsa na data informada. A parcela
                  deste mês continua em aberto, salvo se você antecipar todas as restantes.
                </p>
                <div className="space-y-2">
                  <Label>Quantas parcelas antecipar</Label>
                  <Input
                    type="number"
                    min={1}
                    max={remaining}
                    {...form.register('installmentsToAnticipate', {
                      onChange: (event) => {
                        const next = Number(event.target.value);
                        if (Number.isInteger(next) && next >= 1 && next <= remaining) {
                          form.setValue('amountPaid', nominalAmount(plan, next));
                        }
                      },
                    })}
                  />
                  <p className="text-xs text-slate-500">Restantes: {remaining}. O padrão é antecipar todas.</p>
                </div>
                <div className="space-y-2">
                  <Label>Valor efetivamente pago</Label>
                  <FormCurrencyInput control={form.control} name="amountPaid" placeholder="0,00" />
                </div>
                <div className="space-y-2">
                  <Label>Data do pagamento</Label>
                  <Input type="date" {...form.register('paymentDate')} />
                </div>
                {preview.discount > 0 ? (
                  <p className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-200">
                    Economia de {formatCurrency(preview.discount)} em relação ao valor nominal de {formatCurrency(preview.nominal)}.
                  </p>
                ) : preview.overpaid > 0 ? (
                  <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
                    Pago {formatCurrency(preview.overpaid)} acima do valor nominal de {formatCurrency(preview.nominal)}.
                  </p>
                ) : (
                  <p className="text-sm text-slate-500">Sem desconto em relação ao valor nominal de {formatCurrency(preview.nominal)}.</p>
                )}
                <PaymentMethodField
                  methods={methods}
                  label="Forma de pagamento (opcional)"
                  value={form.watch('paymentMethodId') || undefined}
                  onChange={(value) => form.setValue('paymentMethodId', value)}
                />
                <div className="space-y-2">
                  <Label>Conta (opcional)</Label>
                  <Select
                    value={form.watch('bankAccountId') || 'none'}
                    onValueChange={(value) => form.setValue('bankAccountId', value === 'none' ? null : value)}
                  >
                    <SelectTrigger aria-label="Conta">
                      <SelectValue placeholder="Sem conta" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="none">Sem conta</SelectItem>
                      {accounts?.map((account) => (
                        <SelectItem key={account.id} value={account.id}>
                          {account.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </DialogForm>
            </DialogContent>
          </Dialog>
        </>
      )}
      {anticipations.length > 0 && (
        <div className="space-y-1 text-xs text-slate-500">
          {anticipations.map((item, index) => (
            <div key={item.id} className="flex items-start justify-between gap-2 rounded-lg bg-slate-50 px-2.5 py-2 dark:bg-white/[0.04]">
              <p className="min-w-0">
                {item.notes} · {formatPaymentDate(item.paymentDate)}
                {Number(item.discountAmount) > 0 ? ` · economia ${formatCurrency(Number(item.discountAmount))}` : ''}
              </p>
              {index === 0 && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 shrink-0 px-2 text-red-500 hover:text-red-600"
                  onClick={async () => {
                    await api.delete(`/installment-plans/${plan.id}/anticipations/${item.id}`);
                    onChanged();
                  }}
                >
                  Desfazer
                </Button>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
