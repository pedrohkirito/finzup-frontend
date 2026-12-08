'use client';

import Link from 'next/link';
import { ChevronRight, Users } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { useReceivables } from '@/hooks/use-receivables';
import { RECEIVABLE_TONE } from '@/lib/receivables';
import { cn, formatCurrency } from '@/lib/utils';

/** Resumo de "A receber" no dashboard. Só aparece quando há valor em aberto. */
export function ReceivablesCard() {
  const { data } = useReceivables();
  if (!data || data.totalOpen <= 0.009) return null;
  const people = data.people.filter((person) => person.open > 0.009);
  const tone = data.totalReceived > 0 ? RECEIVABLE_TONE.partial : RECEIVABLE_TONE.open;
  return (
    <Link href="/dashboard/a-receber" className="card-reveal block">
      <Card className={cn('flex items-center justify-between gap-4 p-4 transition-colors hover:bg-slate-50 sm:p-5 dark:hover:bg-white/[0.06]', tone.border)}>
        <div className="flex min-w-0 items-center gap-4">
          <div className={cn('icon-chip', tone.chip)}>
            <Users className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">A receber</p>
            <p className={cn('text-xl font-bold tracking-tight tabular-nums', tone.text)}>{formatCurrency(data.totalOpen)}</p>
          </div>
        </div>
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0 text-right">
            <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">Pessoas</p>
            <p className="truncate text-sm font-semibold">
              {people.length} {people.length === 1 ? 'pessoa' : 'pessoas'}
            </p>
          </div>
          <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
        </div>
      </Card>
    </Link>
  );
}
