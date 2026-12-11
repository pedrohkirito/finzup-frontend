'use client';

import { Lock, LockOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useMonths, useMonthStore } from '@/hooks/use-month';
import { formatMonthTitle } from '@/lib/utils';

/**
 * Aviso de mês fechado no topo das telas. O usuário pode editar sem reabrir: o mês continua fechado
 * (conferido) e a liberação vale até trocar de mês ou recarregar a página.
 */
export function ClosedMonthEditBanner() {
  const { selectedMonthId, unlockedClosedMonthId, setUnlockedClosedMonthId } = useMonthStore();
  const { data: months } = useMonths();
  const month = months?.find((m) => m.id === selectedMonthId);
  if (!month || month.status !== 'closed') return null;

  const label = formatMonthTitle(month.year, month.month);
  const unlocked = unlockedClosedMonthId === month.id;

  const toggle = (next: string | null) => setUnlockedClosedMonthId(next);

  if (unlocked) {
    return (
      <div className="mb-4 flex flex-col gap-2 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-400/30 dark:bg-amber-400/10 dark:text-amber-100">
        <p className="flex items-start gap-2">
          <LockOpen className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            Você está editando {label}, um mês já fechado. As mudanças alteram valores que você já conferiu; o mês continua
            fechado.
          </span>
        </p>
        <Button size="sm" variant="outline" className="shrink-0" onClick={() => toggle(null)}>
          Terminar edição
        </Button>
      </div>
    );
  }

  return (
    <div className="mb-4 flex flex-col gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-700 sm:flex-row sm:items-center sm:justify-between dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200">
      <p className="flex items-start gap-2">
        <Lock className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden />
        <span>{label} está fechado. Para corrigir algo, edite mesmo assim, sem precisar reabrir o mês.</span>
      </p>
      <Button size="sm" variant="outline" className="shrink-0" onClick={() => toggle(month.id)}>
        Editar mesmo assim
      </Button>
    </div>
  );
}
