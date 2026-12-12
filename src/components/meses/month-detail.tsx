'use client';

import { Flag } from 'lucide-react';
import { cn, formatCurrency, formatMonthTitle } from '@/lib/utils';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import type { OverviewMonth } from '@/hooks/use-months-overview';
import { MonthDot, signedCurrency } from '@/components/meses/month-row';

const MONTH_NAMES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/**
 * Detalhe de um mês da tela Meses (folha que sobe de baixo no celular): sobra, acumulado, parcelas que
 * terminam, entradas e saídas (com a estimativa de avulsos) e o botão de abrir ou planejar o mês.
 */
export function MonthDetail({
  month,
  canPlan,
  planning,
  onClose,
  onOpen,
  onPlan,
}: {
  month: OverviewMonth | null;
  canPlan: boolean;
  planning: boolean;
  onClose: () => void;
  onOpen: (m: OverviewMonth) => void;
  onPlan: (m: OverviewMonth) => void;
}) {
  const m = month;
  const name = m ? MONTH_NAMES[m.month - 1] : '';
  const next = m ? MONTH_NAMES[m.month % 12] : '';
  return (
    <Dialog open={!!m} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        {m && (
          <>
            <DialogHeader className="text-left">
              <DialogTitle className="flex items-center gap-2">
                <MonthDot month={m} />
                {formatMonthTitle(m.year, m.month)}
              </DialogTitle>
            </DialogHeader>

            <div className={cn('grid gap-2', m.accumulated !== null && 'grid-cols-2')}>
              <div className="rounded-2xl bg-slate-50 px-3 py-2.5 dark:bg-white/[0.04]">
                <p className="text-xs text-slate-500 dark:text-slate-400">Sobra do mês</p>
                <p className={cn('mt-0.5 text-xl font-bold tabular-nums', m.net < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-700 dark:text-emerald-400')}>
                  {signedCurrency(m.net)}
                </p>
              </div>
              {m.accumulated !== null && (
                <div className="rounded-2xl bg-brand-50 px-3 py-2.5 dark:bg-brand-500/10">
                  <p className="text-xs text-brand-700 dark:text-brand-300">Acumulado até aqui</p>
                  <p className="mt-0.5 text-xl font-bold tabular-nums text-brand-800 dark:text-brand-200">{formatCurrency(m.accumulated)}</p>
                </div>
              )}
            </div>

            {m.endings.map((e) => (
              <p key={e.name} className="flex gap-2.5 rounded-2xl bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800 dark:bg-emerald-400/10 dark:text-emerald-300">
                <Flag className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
                <span>
                  <strong className="font-semibold">Última parcela: {e.name}.</strong> De {next} em diante sobram mais {formatCurrency(e.amount)} por mês.
                </span>
              </p>
            ))}

            <dl className="text-sm">
              <div className="flex justify-between gap-3 py-2">
                <dt className="text-slate-600 dark:text-slate-300">Entradas</dt>
                <dd className="font-medium tabular-nums text-emerald-700 dark:text-emerald-400">{formatCurrency(m.inflow)}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-dashed border-slate-200 py-2 dark:border-white/10">
                <dt className="text-slate-600 dark:text-slate-300">Saídas</dt>
                <dd className="font-medium tabular-nums text-slate-900 dark:text-white">{formatCurrency(m.outflow)}</dd>
              </div>
              {m.oneOffEstimate > 0 && (
                <div className="flex justify-between gap-3 border-t border-dashed border-slate-200 py-2 dark:border-white/10">
                  <dt className="text-slate-600 dark:text-slate-300">
                    inclui gastos avulsos <span className="text-xs text-slate-500 dark:text-slate-400">(estimativa pela média)</span>
                  </dt>
                  <dd className="tabular-nums text-slate-700 dark:text-slate-200">{formatCurrency(m.oneOffEstimate)}</dd>
                </div>
              )}
            </dl>

            {m.monthId ? (
              <Button className="w-full" onClick={() => onOpen(m)}>
                Abrir {name}
              </Button>
            ) : canPlan ? (
              <Button className="w-full" disabled={planning} onClick={() => onPlan(m)}>
                {planning ? 'Planejando…' : `Planejar até ${name}`}
              </Button>
            ) : (
              <p className="text-center text-xs text-slate-500 dark:text-slate-400">Este mês ainda está longe demais para planejar.</p>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
