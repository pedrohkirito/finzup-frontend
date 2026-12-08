'use client';

import { ArrowDownToLine, ArrowUpFromLine, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DEFAULT_POCKET_COLOR, POCKET_ICONS, goalDateLabel } from '@/lib/pockets';
import { cn, formatCurrency } from '@/lib/utils';
import type { Pocket } from '@/types';

/** Ícone da caixinha pelo nome salvo (cofrinho quando não houver). */
export function PocketIcon({ name, className }: { name: string | null | undefined; className?: string }) {
  const entry = (name ? POCKET_ICONS[name] : undefined) ?? POCKET_ICONS.piggy;
  return <entry.icon className={className} />;
}

export function PocketBar({ percent, color }: { percent: number; color: string }) {
  return (
    <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
      <div className="h-full rounded-full transition-[width]" style={{ width: `${Math.max(0, Math.min(100, percent))}%`, backgroundColor: color }} />
    </div>
  );
}

const chipClass = 'rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300';

export function PocketCard({
  pocket,
  onOpen,
  onDeposit,
  onWithdraw,
}: {
  pocket: Pocket;
  onOpen: () => void;
  onDeposit: () => void;
  onWithdraw: () => void;
}) {
  const color = pocket.color ?? DEFAULT_POCKET_COLOR;
  const { goal } = pocket;
  return (
    <Card className="space-y-3 p-4" style={{ borderColor: `${color}55` }}>
      <button type="button" onClick={onOpen} className="flex w-full cursor-pointer items-center gap-3 text-left" aria-label={`Abrir ${pocket.name}`}>
        <span className="icon-chip shrink-0" style={{ backgroundColor: `${color}22`, color }}>
          <PocketIcon name={pocket.icon} className="h-4 w-4" />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold">{pocket.name}</span>
          <span className="block text-xl font-bold tracking-tight tabular-nums">{formatCurrency(pocket.balance)}</span>
        </span>
        <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
      </button>

      {goal.percent != null && (
        <div className="space-y-1.5">
          <PocketBar percent={goal.percent} color={color} />
          <div className="flex flex-wrap gap-1.5">
            <span className={cn(chipClass, goal.reached && 'bg-brand-green-500/15 text-brand-green-700 dark:text-brand-green-400')}>
              {goal.reached ? 'Meta batida' : `${Math.round(goal.percent)}% de ${formatCurrency(pocket.goalAmount ?? 0)}`}
            </span>
            {!goal.reached && goal.remaining != null && <span className={chipClass}>Faltam {formatCurrency(goal.remaining)}</span>}
            {pocket.goalDate && <span className={chipClass}>Até {goalDateLabel(pocket.goalDate)}</span>}
            {goal.monthlyNeeded != null && <span className={chipClass}>{formatCurrency(goal.monthlyNeeded)}/mês</span>}
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 gap-2">
        <Button size="sm" onClick={onDeposit}>
          <ArrowDownToLine className="h-4 w-4" />
          Guardar
        </Button>
        <Button size="sm" variant="outline" onClick={onWithdraw} disabled={pocket.balance <= 0}>
          <ArrowUpFromLine className="h-4 w-4" />
          Retirar
        </Button>
      </div>
    </Card>
  );
}
