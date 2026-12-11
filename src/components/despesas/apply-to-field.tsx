'use client';

import { Label } from '@/components/ui/label';
import { SegmentedControl } from '@/components/finance/segmented-control';

/** Alcance de uma mudança de valor em item recorrente (assinatura, parcelamento). */
export type ApplyTo = 'this' | 'this_and_next' | 'all';

const OPTIONS: { value: ApplyTo; label: string }[] = [
  { value: 'this', label: 'Só este mês' },
  { value: 'this_and_next', label: 'Este e os próximos' },
  { value: 'all', label: 'Todos os meses' },
];

const HINTS: Record<ApplyTo, string> = {
  this: 'Muda só o valor deste mês. Os outros meses continuam como estão.',
  this_and_next: 'Muda o valor deste mês e dos próximos. Os meses anteriores continuam como estão.',
  all: 'Muda o valor em todos os meses, inclusive nos anteriores e nos já fechados.',
};

/** Escolha de onde o novo valor vale. Aparece quando o valor do item foi alterado na edição. */
export function ApplyToField({ value, onChange }: { value: ApplyTo; onChange: (value: ApplyTo) => void }) {
  return (
    <div className="space-y-2">
      <Label>Aplicar o novo valor a</Label>
      <SegmentedControl
        ariaLabel="Aplicar o novo valor a"
        options={OPTIONS}
        value={value}
        onChange={onChange}
        size="sm"
        className="flex w-full"
      />
      <p className="text-xs text-slate-500 dark:text-slate-400">{HINTS[value]}</p>
    </div>
  );
}
