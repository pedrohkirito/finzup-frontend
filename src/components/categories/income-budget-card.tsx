'use client';

import { Scale, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ProgressRing } from '@/components/categories/progress-ring';
import { STATUS_STYLE, type BudgetStatus } from '@/lib/category-visuals';
import { cn, formatCurrency } from '@/lib/utils';
import type { IncomePlan, IncomePlanStatus } from '@/types';

type View = { status: BudgetStatus; label: string; message: string };

const percent = (value: number) => `${Math.round(value)}%`;

/** Textos do estado: reaproveita as cores do anel das categorias (verde / amarelo / vermelho / cinza). */
export function describePlan(plan: IncomePlan): View {
  const left = formatCurrency(Math.abs(plan.unbudgeted));
  if (plan.status === 'sem_receita') {
    return {
      status: 'none',
      label: 'Sem receita',
      message: 'Nenhuma receita entra na comparação neste mês. Lance uma receita ou escolha quais receitas contar.',
    };
  }
  if (plan.budgeted <= 0) {
    return {
      status: 'none',
      label: 'Sem limites',
      message: 'Você ainda não definiu limites nas categorias. Defina os limites para comparar com a receita.',
    };
  }
  const byStatus: Record<Exclude<IncomePlanStatus, 'sem_receita'>, View> = {
    saudavel: {
      status: 'ok',
      label: 'Saudável',
      message: `Seus limites usam ${percent(plan.commitmentPercent)} da receita e sobram ${left} sem destino. Dá para guardar ou reforçar uma categoria.`,
    },
    apertado: {
      status: 'warn',
      label: 'Apertado',
      message: `Seus limites usam ${percent(plan.commitmentPercent)} da receita e sobram só ${left}: pouco espaço para imprevistos e para guardar.`,
    },
    acima: {
      status: 'over',
      label: 'Acima da receita',
      message: `Seus limites somam ${left} a mais do que a receita. Reduza algum limite ou inclua mais receitas na conta.`,
    },
  };
  return byStatus[plan.status];
}

function Stat({ label, value, hint, tone }: { label: string; value: string; hint?: string; tone?: string }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2.5 sm:block dark:bg-white/[0.04]">
      <div className="min-w-0">
        <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">{label}</p>
        {hint && <p className="truncate text-[11px] tabular-nums text-slate-400">{hint}</p>}
      </div>
      <p className={cn('shrink-0 text-sm font-bold tabular-nums text-slate-900 sm:mt-0.5 dark:text-white', tone)}>{value}</p>
    </div>
  );
}

/** Barra empilhada na escala da receita: gasto, o que ainda está reservado nos limites e o que sobra. */
function PlanBar({ plan, color }: { plan: IncomePlan; color: { from: string; to: string } }) {
  const scale = Math.max(plan.income, plan.budgeted, plan.spent, 1);
  const spent = Math.min(plan.spent, scale);
  const reserved = Math.max(0, plan.budgeted - plan.spent);
  const free = Math.max(0, plan.income - Math.max(plan.budgeted, plan.spent));
  const width = (value: number) => `${(value / scale) * 100}%`;
  const overflow = scale > plan.income && plan.income > 0;

  return (
    <div>
      <div
        className="relative flex h-3.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10"
        role="img"
        aria-label={`Gasto ${formatCurrency(plan.spent)}, orçado ${formatCurrency(plan.budgeted)}, receita ${formatCurrency(plan.income)}`}
      >
        <div style={{ width: width(spent), background: `linear-gradient(90deg, ${color.from}, ${color.to})` }} />
        <div style={{ width: width(reserved), backgroundColor: color.to, opacity: 0.3 }} />
        <div style={{ width: width(free) }} className="bg-slate-200 dark:bg-white/20" />
        {overflow && (
          <span
            className="absolute inset-y-0 w-0.5 bg-slate-900 dark:bg-white"
            style={{ left: width(plan.income) }}
            title="Fim da receita"
          />
        )}
      </div>
      <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400">
        <li className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color.to }} /> Gasto
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color.to, opacity: 0.3 }} /> Ainda reservado nos limites
        </li>
        <li className="flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-slate-300 dark:bg-white/30" /> Sem destino
        </li>
        {overflow && (
          <li className="flex items-center gap-1.5">
            <span className="h-2.5 w-0.5 bg-slate-900 dark:bg-white" /> Fim da receita
          </li>
        )}
      </ul>
    </div>
  );
}

export function IncomeBudgetCard({
  plan,
  monthTitle,
  onConfigure,
}: {
  plan: IncomePlan;
  monthTitle: string;
  onConfigure: () => void;
}) {
  const view = describePlan(plan);
  const style = STATUS_STYLE[view.status];
  const included = plan.sources.filter((s) => s.included).length;
  const sourcesLabel =
    plan.sources.length === 0
      ? 'sem receitas cadastradas'
      : plan.isDefault
        ? `todas as receitas (${plan.sources.length})`
        : `${included} de ${plan.sources.length} receitas`;
  const over = plan.income > 0 && plan.unbudgeted < 0;
  const spentOverIncome = plan.income > 0 && plan.spent > plan.income;

  return (
    <section
      aria-label="Orçamento x Receitas"
      className="rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-5 dark:border-white/10 dark:bg-white/[0.05] dark:shadow-none"
    >
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-500/10 text-brand-600 dark:text-brand-300" aria-hidden>
            <Scale className="h-5 w-5" />
          </span>
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">Orçamento x Receitas</h2>
            <p className="truncate text-xs text-slate-500 dark:text-slate-400">
              {monthTitle} · {sourcesLabel}
            </p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={onConfigure} className="min-h-11 w-full shrink-0 sm:min-h-9 sm:w-auto">
          <SlidersHorizontal className="h-4 w-4" /> Configurar receitas
        </Button>
      </div>

      <div className="mt-4 flex items-center gap-4">
        <ProgressRing percent={plan.commitmentPercent} status={view.status} size={84} stroke={10}>
          {view.status === 'none' ? (
            <span className="text-sm font-semibold text-slate-400">—</span>
          ) : (
            <span className={cn('text-base font-bold tabular-nums', style.text)}>{percent(plan.commitmentPercent)}</span>
          )}
        </ProgressRing>
        <div className="min-w-0 flex-1">
          <span className={cn('inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold', style.chip)}>{view.label}</span>
          <p className="mt-1.5 text-sm leading-snug text-slate-600 dark:text-slate-300">{view.message}</p>
        </div>
      </div>

      {plan.income > 0 && (
        <div className="mt-4">
          <PlanBar plan={plan} color={{ from: style.from, to: style.to }} />
        </div>
      )}

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <Stat label="Receita" value={formatCurrency(plan.income)} />
        <Stat label="Orçado" value={formatCurrency(plan.budgeted)} hint={plan.income > 0 ? `${percent(plan.commitmentPercent)} da receita` : undefined} />
        <Stat
          label={over ? 'Acima da receita' : 'Sem destino'}
          value={formatCurrency(over ? Math.abs(plan.unbudgeted) : Math.max(0, plan.unbudgeted))}
          tone={over ? 'text-red-600 dark:text-red-400' : undefined}
        />
      </div>

      <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
        Gasto até agora: <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">{formatCurrency(plan.spent)}</span>
        {plan.income > 0 && <span> · {percent(plan.spentPercent)} da receita</span>}
        {spentOverIncome && <span className="font-semibold text-red-600 dark:text-red-400"> · já passou da receita do mês</span>}
      </p>
    </section>
  );
}
