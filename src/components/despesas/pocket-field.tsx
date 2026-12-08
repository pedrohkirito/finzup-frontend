'use client';

import { useEffect } from 'react';
import type { UseFormReturn } from 'react-hook-form';
import { Label } from '@/components/ui/label';
import { useEffectiveSpace } from '@/hooks/use-spaces';
import { usePockets } from '@/hooks/use-pockets';
import { formatCurrency } from '@/lib/utils';
import type { OneOffExpenseInput, OneOffExpenseValues } from '@/components/despesas/one-off-expense-form';

/**
 * "Pagar com a caixinha": a despesa conta normalmente e a caixinha diminui.
 * Só aparece quando há caixinha no espaço da despesa e a forma de pagamento não é cartão de crédito.
 */
export function PocketField({
  form,
  creditSelected,
}: {
  form: UseFormReturn<OneOffExpenseInput, unknown, OneOffExpenseValues>;
  creditSelected: boolean;
}) {
  const { data } = usePockets();
  const space = useEffectiveSpace(form.watch('spaceId'));
  const value = form.watch('pocketId') ?? '';
  // Cartão de crédito não sai da caixinha na hora: solta o vínculo.
  useEffect(() => {
    if (creditSelected && value) form.setValue('pocketId', null, { shouldDirty: true });
  }, [creditSelected, value, form]);
  const options = (data?.items ?? []).filter((pocket) => !space || pocket.spaceId === space.id);
  if (creditSelected || (options.length === 0 && !value)) return null;

  return (
    <div className="space-y-2">
      <Label htmlFor="expense-pocket">Pagar com a caixinha</Label>
      <select
        id="expense-pocket"
        value={value}
        onChange={(event) => form.setValue('pocketId', event.target.value || null, { shouldDirty: true })}
        className="flex h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-base md:h-10 md:text-sm dark:border-white/10 dark:bg-white/[0.05]"
      >
        <option value="">Não, sai do saldo livre</option>
        {options.map((pocket) => (
          <option key={pocket.id} value={pocket.id}>
            {pocket.name} · {formatCurrency(pocket.balance)}
          </option>
        ))}
      </select>
    </div>
  );
}
