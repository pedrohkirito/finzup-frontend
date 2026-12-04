import type { ReactNode } from 'react';
import { Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { buildDonutSlices, type DonutSlice } from '@/lib/category-visuals';
import { cn, formatCurrency } from '@/lib/utils';

const SIZE = 168;
const STROKE = 22;

/** Rosca compartilhada pelos gráficos de categorias e de orçamento x receitas. */
export function CategoryDonut({
  slices,
  total,
  centerLabel,
  centerValue,
  ariaLabel,
}: {
  slices: DonutSlice[];
  total: number;
  centerLabel: string;
  centerValue: ReactNode;
  ariaLabel: string;
}) {
  const radius = (SIZE - STROKE) / 2;
  const circumference = 2 * Math.PI * radius;
  const gap = slices.length > 1 ? 3 : 0;
  const scale = total > 0 ? total : 1;

  return (
    <div className="relative mx-auto shrink-0" style={{ width: SIZE, height: SIZE }}>
      <svg
        width={SIZE}
        height={SIZE}
        viewBox={`0 0 ${SIZE} ${SIZE}`}
        className="-rotate-90"
        role="img"
        aria-label={ariaLabel}
      >
        <circle cx={SIZE / 2} cy={SIZE / 2} r={radius} fill="none" strokeWidth={STROKE} className="stroke-slate-100 dark:stroke-white/[0.08]" />
        {slices.map((slice, index) => {
          const length = (slice.value / scale) * circumference;
          const offset = slices.slice(0, index).reduce((sum, s) => sum + (s.value / scale) * circumference, 0);
          const visible = Math.max(length - gap, 0.5);
          return (
            <circle
              key={slice.id}
              cx={SIZE / 2}
              cy={SIZE / 2}
              r={radius}
              fill="none"
              stroke={slice.color}
              strokeWidth={STROKE}
              strokeDasharray={`${visible} ${circumference - visible}`}
              strokeDashoffset={-offset}
            />
          );
        })}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
        <span className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{centerLabel}</span>
        <span className="mt-0.5 text-lg font-bold leading-tight tabular-nums text-slate-900 dark:text-white">
          {centerValue}
        </span>
      </div>
    </div>
  );
}

function Donut({ slices, total }: { slices: DonutSlice[]; total: number }) {
  return (
    <CategoryDonut
      slices={slices}
      total={total}
      centerLabel="Gasto"
      centerValue={formatCurrency(total)}
      ariaLabel={`Gasto por categoria: ${slices.map((s) => `${s.name} ${s.pct.toFixed(0)}%`).join(', ')}`}
    />
  );
}

function EmptyDonut() {
  return (
    <div className="relative mx-auto shrink-0" style={{ width: SIZE, height: SIZE }}>
      <svg width={SIZE} height={SIZE} viewBox={`0 0 ${SIZE} ${SIZE}`} aria-hidden>
        <circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={(SIZE - STROKE) / 2}
          fill="none"
          strokeWidth={STROKE}
          strokeDasharray="4 8"
          className="stroke-slate-200 dark:stroke-white/10"
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
        <span className="text-xs text-slate-400">Sem gastos nas categorias neste mês</span>
      </div>
    </div>
  );
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-slate-50 px-2.5 py-2.5 dark:bg-white/[0.05]">
      <p className="text-[11px] font-medium leading-tight text-slate-500 dark:text-slate-400">{label}</p>
      <p className={cn('mt-0.5 text-[13px] font-bold tabular-nums text-slate-900 sm:text-sm dark:text-white', tone)}>{value}</p>
    </div>
  );
}

/** Topo da tela de categorias: distribuição do gasto do mês e o resumo dos limites. */
export function SpendingOverview({
  rows,
  totalLimit,
  limitedSpent,
  monthTitle,
  onSuggest,
  actions,
}: {
  rows: { id: string; name: string; value: number; color: string }[];
  totalLimit: number;
  /** Gasto só das categorias que têm limite — o que se compara com o limite total. */
  limitedSpent: number;
  monthTitle: string;
  onSuggest?: () => void;
  actions?: React.ReactNode;
}) {
  const slices = buildDonutSlices(rows);
  const total = slices.reduce((sum, s) => sum + s.value, 0);
  const remaining = totalLimit - limitedSpent;
  const hasLimits = totalLimit > 0;

  return (
    <Card className="flex h-full flex-col p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Para onde foi o dinheiro</h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{monthTitle}</p>
        </div>
        {actions}
        {onSuggest && (
          <Button type="button" variant="outline" size="sm" onClick={onSuggest} className="shrink-0">
            <Sparkles className="h-4 w-4 text-amber-500" />
            Sugerir orçamento
          </Button>
        )}
      </div>

      <div className="mt-4 flex min-h-0 flex-1 flex-col gap-5 sm:flex-row sm:items-center">
        {slices.length > 0 ? <Donut slices={slices} total={total} /> : <EmptyDonut />}
        <ul className="min-w-0 flex-1 space-y-2">
          {slices.map((slice) => (
            <li key={slice.id} className="flex items-center gap-2.5 text-sm">
              <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ backgroundColor: slice.color }} aria-hidden />
              <span className="min-w-0 flex-1 truncate text-slate-700 dark:text-slate-200">{slice.name}</span>
              <span className="shrink-0 tabular-nums text-slate-500 dark:text-slate-400">{formatCurrency(slice.value)}</span>
              <span className="w-10 shrink-0 text-right text-xs font-semibold tabular-nums text-slate-900 dark:text-white">
                {slice.pct < 1 ? '<1%' : `${slice.pct.toFixed(0)}%`}
              </span>
            </li>
          ))}
          {slices.length === 0 && (
            <li className="text-sm text-slate-500 dark:text-slate-400">
              Quando você lançar despesas com categoria, a divisão aparece aqui.
            </li>
          )}
        </ul>
      </div>

      {hasLimits && (
        <div className="mt-auto grid grid-cols-3 gap-2 pt-4">
          <Stat label="Gasto" value={formatCurrency(limitedSpent)} />
          <Stat label="Limite total" value={formatCurrency(totalLimit)} />
          <Stat
            label={remaining >= 0 ? 'Disponível' : 'Acima do limite'}
            value={formatCurrency(Math.abs(remaining))}
            tone={remaining >= 0 ? 'text-brand-green-700 dark:text-brand-green-400' : 'text-red-600 dark:text-red-400'}
          />
        </div>
      )}
    </Card>
  );
}
