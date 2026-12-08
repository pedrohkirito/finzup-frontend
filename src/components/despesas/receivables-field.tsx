'use client';

import type { UseFormReturn } from 'react-hook-form';
import { Plus, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import { useReceivablePeople } from '@/hooks/use-receivables';
import { cn, formatCurrency } from '@/lib/utils';
import type { OneOffExpenseInput, OneOffExpenseValues } from '@/components/despesas/one-off-expense-form';

type Row = { id?: string; personName: string; amount: number };

/** "Cobrar de alguém": uma ou mais pessoas, cada uma com quanto deve. A parte do usuário é o que sobra do valor pago. */
export function ReceivablesField({ form }: { form: UseFormReturn<OneOffExpenseInput, unknown, OneOffExpenseValues> }) {
  const rows = (form.watch('receivables') ?? []) as Row[];
  const total = Number(form.watch('amount')) || 0;
  const enabled = rows.length > 0;
  const { data: people = [] } = useReceivablePeople(enabled);
  const charged = rows.reduce((sum, row) => sum + (Number(row.amount) || 0), 0);
  const own = Math.round((total - charged) * 100) / 100;
  const over = own < -0.009;

  const setRows = (next: Row[]) => form.setValue('receivables', next, { shouldDirty: true, shouldValidate: form.formState.isSubmitted });
  const update = (index: number, patch: Partial<Row>) => setRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  return (
    <div className="space-y-3 rounded-xl border border-slate-200 p-3 dark:border-white/10">
      <div className="flex items-center justify-between gap-3">
        <Label htmlFor="charge-switch" className="cursor-pointer">Cobrar de alguém</Label>
        <Switch
          id="charge-switch"
          aria-label="Cobrar de alguém"
          checked={enabled}
          onCheckedChange={(on) => setRows(on ? [{ personName: '', amount: total }] : [])}
        />
      </div>
      {enabled && (
        <>
          <datalist id="receivable-people">
            {people.map((name) => (
              <option key={name} value={name} />
            ))}
          </datalist>
          <ul className="space-y-2">
            {rows.map((row, index) => (
              <li key={row.id ?? index} className="grid grid-cols-[1fr_8.5rem_auto] items-center gap-2">
                <Input
                  list="receivable-people"
                  placeholder="Quem deve"
                  aria-label="Quem deve"
                  value={row.personName}
                  onChange={(event) => update(index, { personName: event.target.value })}
                />
                <CurrencyInput aria-label="Quanto deve" value={row.amount} onChange={(value) => update(index, { amount: value })} />
                <button
                  type="button"
                  aria-label="Remover pessoa"
                  className="rounded-lg p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10"
                  onClick={() => setRows(rows.filter((_, i) => i !== index))}
                >
                  <X className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              className="flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline dark:text-brand-300"
              onClick={() => setRows([...rows, { personName: '', amount: Math.max(0, own) }])}
            >
              <Plus className="h-3.5 w-3.5" />
              Dividir com outra pessoa
            </button>
            <p className={cn('text-xs tabular-nums', over ? 'font-medium text-red-600 dark:text-red-400' : 'text-slate-500 dark:text-slate-400')}>
              {over ? `Passa ${formatCurrency(-own)} do valor pago` : `Sua parte: ${formatCurrency(own)}`}
            </p>
          </div>
        </>
      )}
    </div>
  );
}
