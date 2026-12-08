'use client';

import { useEffect, useState } from 'react';
import { CircleCheck, Clock, TriangleAlert } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { dueLabel, dueStatus } from '@/lib/due-status';

/**
 * Pago / em aberto de uma conta com vencimento (ex.: DAS da empresa).
 * Destaca em âmbar quando vence em poucos dias e em vermelho quando venceu e ainda está em aberto.
 */
export function DuePaymentToggle({
  isPaid,
  isMonthOpen,
  day,
  year,
  month,
  onChange,
}: {
  isPaid: boolean;
  isMonthOpen: boolean;
  day?: number | null;
  year: number;
  month: number;
  onChange: (paid: boolean) => void | Promise<void>;
}) {
  const [paid, setPaid] = useState(isPaid);
  useEffect(() => setPaid(isPaid), [isPaid]);

  const { state, daysLeft } = dueStatus({ day, year, month, paid });
  const label = dueLabel(state, daysLeft, day);
  const tone =
    state === 'paid'
      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400'
      : state === 'overdue'
        ? 'bg-red-100 text-red-700 dark:bg-red-500/15 dark:text-red-400'
        : state === 'soon'
          ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300'
          : 'bg-slate-100 text-slate-600 dark:bg-white/[0.06] dark:text-slate-300';
  const Icon = state === 'paid' ? CircleCheck : state === 'overdue' || state === 'soon' ? TriangleAlert : Clock;

  const toggle = () => {
    const previous = paid;
    setPaid(!previous);
    void Promise.resolve(onChange(!previous)).catch(() => setPaid(previous));
  };

  const chip = (
    <Badge variant="secondary" className={cn('h-6 shrink-0 gap-1 px-1.5 text-[11px]', tone)}>
      <Icon className="h-3 w-3" />
      {label}
    </Badge>
  );
  if (!isMonthOpen) return chip;

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={paid}
      aria-label={paid ? 'Marcar como em aberto' : 'Marcar como paga'}
      title={paid ? 'Toque para marcar como em aberto' : 'Toque para marcar como paga'}
      className="flex min-h-11 items-center md:min-h-0"
    >
      {chip}
    </button>
  );
}
