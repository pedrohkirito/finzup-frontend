'use client';

import { cn } from '@/lib/utils';
import { areValuesHidden } from '@/lib/privacy';
import type { OverviewMonth } from '@/hooks/use-months-overview';

const SHORT_MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function shortMonthLabel(year: number, month: number) {
  return `${SHORT_MONTHS[month - 1]}/${String(year).slice(2)}`;
}

function compact(value: number) {
  if (areValuesHidden()) return '••••';
  const abs = Math.abs(value);
  const sign = value < 0 ? '−' : '';
  if (abs >= 1000) return `${sign}R$ ${(abs / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return `${sign}R$ ${abs.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;
}

function signed(value: number) {
  if (areValuesHidden()) return '••••';
  const text = Math.abs(value).toLocaleString('pt-BR', { maximumFractionDigits: 0 });
  return `${value < 0 ? '−' : '+'}R$ ${text}`;
}

/**
 * Barras da sobra acumulada, do mês de hoje em diante (visual do protótipo).
 * Mês atual cheio; planejados claros; previstos tracejados. Clicar num mês existente abre o mês.
 */
export function AccumulatedChart({ months, onOpen }: { months: OverviewMonth[]; onOpen: (m: OverviewMonth) => void }) {
  const values = months.map((m) => m.accumulated ?? 0);
  const max = Math.max(0, ...values);
  const min = Math.min(0, ...values);
  const span = max - min || 1;
  // Altura útil das barras (px) e posição da linha do zero.
  const H = 180;
  const zeroFromBottom = (-min / span) * H;

  return (
    <div className="overflow-x-auto">
      <div className="flex min-w-[36rem] items-stretch gap-1.5 sm:gap-2">
        {months.map((m) => {
          const value = m.accumulated ?? 0;
          const height = Math.max(2, (Math.abs(value) / span) * H);
          const bottom = value >= 0 ? zeroFromBottom : zeroFromBottom - height;
          const current = m.status === 'open';
          const forecast = m.status === 'forecast';
          const clickable = !!m.monthId;
          return (
            <button
              key={`${m.year}-${m.month}`}
              type="button"
              disabled={!clickable}
              onClick={() => onOpen(m)}
              title={clickable ? 'Abrir este mês' : 'Mês previsto: ainda não foi planejado'}
              className={cn(
                'group flex min-w-0 flex-1 flex-col items-center rounded-xl px-1 pb-2 pt-3 text-center transition-colors',
                current && 'bg-brand-50/70 dark:bg-white/[0.05]',
                clickable ? 'cursor-pointer hover:bg-slate-50 dark:hover:bg-white/[0.04]' : 'cursor-default',
              )}
            >
              <div className="relative w-full" style={{ height: H + 22 }}>
                <span
                  className={cn(
                    'absolute inset-x-0 text-[11px] font-semibold tabular-nums sm:text-xs',
                    value < 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-700 dark:text-slate-200',
                  )}
                  style={{ bottom: Math.max(bottom + height, zeroFromBottom) + 4 }}
                >
                  {compact(value)}
                </span>
                <div
                  className={cn(
                    'absolute left-1/2 w-[70%] max-w-14 -translate-x-1/2 rounded-md',
                    value < 0
                      ? 'bg-red-400/80 dark:bg-red-500/70'
                      : current
                        ? 'bg-gradient-to-t from-emerald-500 to-cyan-500'
                        : forecast
                          ? 'border-2 border-dashed border-cyan-500/80 bg-cyan-500/[0.07]'
                          : 'bg-cyan-500/35 dark:bg-cyan-400/30',
                  )}
                  style={{ bottom, height }}
                />
                <div className="absolute inset-x-0 border-t border-dashed border-slate-300 dark:border-white/15" style={{ bottom: zeroFromBottom }} />
              </div>
              <span className={cn('mt-1 text-xs sm:text-sm', current ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-600 dark:text-slate-300')}>
                {shortMonthLabel(m.year, m.month)}
              </span>
              <span className={cn('text-[10px] tabular-nums sm:text-[11px]', m.net < 0 ? 'text-red-600 dark:text-red-400' : 'text-emerald-600 dark:text-emerald-400')}>
                {signed(m.net)} no mês
              </span>
              {current && <span className="mt-0.5 text-[10px] font-medium text-brand-700 dark:text-brand-300">Mês atual</span>}
              {m.endings.length > 0 && (
                <span
                  className="mt-1 max-w-full truncate rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-400/10 dark:text-emerald-300"
                  title={`Termina: ${m.endings.join(', ')}`}
                >
                  fim: {m.endings.join(', ')}
                </span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
