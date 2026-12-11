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
  this: 'Muda só este mês. Os outros meses continuam como estão.',
  this_and_next: 'Muda este mês e os próximos. Os meses anteriores continuam como estão.',
  all: 'Muda todos os meses, inclusive os anteriores e os já fechados.',
};

/** Escolha de em quais meses a edição de um item recorrente vale. */
export function ApplyToField({
  value,
  onChange,
  label = 'Aplicar o novo valor a',
}: {
  value: ApplyTo;
  onChange: (value: ApplyTo) => void;
  label?: string;
}) {
  return (
    <div className="space-y-2">
      <Label>{label}</Label>
      <SegmentedControl
        ariaLabel={label}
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
