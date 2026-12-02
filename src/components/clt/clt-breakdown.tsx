'use client';

import { cn, formatCurrency } from '@/lib/utils';
import type { CltResult } from '@/lib/clt-simulations';

const pct = (v: number) => `${v.toLocaleString('pt-BR', { maximumFractionDigits: 2 })}%`;

export function CltBreakdown({ result }: { result: CltResult }) {
  return (
    <div className="space-y-4">
      <div className="rounded-xl bg-emerald-50 p-4 dark:bg-emerald-500/10">
        <p className="text-sm text-emerald-800 dark:text-emerald-200">Valor líquido</p>
        <p className="text-3xl font-semibold tracking-tight text-emerald-900 dark:text-emerald-100">{formatCurrency(result.net)}</p>
        <p className="mt-1 text-xs text-emerald-800/80 dark:text-emerald-200/80">
          Bruto {formatCurrency(result.totalEarnings)} · descontos {formatCurrency(result.totalDeductions)}
        </p>
      </div>

      <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
        {result.lines.map((l) => (
          <li key={l.key} className="flex items-start justify-between gap-3 py-2.5">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-800 dark:text-slate-100">{l.label}</p>
              {l.type === 'deduction' && l.base != null ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Base {formatCurrency(l.base)}
                  {l.ratePercent != null ? ` · alíquota ${pct(l.ratePercent)}` : ''}
                </p>
              ) : null}
              {l.note ? <p className="text-xs text-slate-500 dark:text-slate-400">{l.note}</p> : null}
            </div>
            <span
              className={cn(
                'shrink-0 text-sm font-semibold tabular-nums',
                l.type === 'deduction' ? 'text-rose-600 dark:text-rose-400' : 'text-slate-900 dark:text-white',
              )}
            >
              {l.type === 'deduction' ? '− ' : ''}
              {formatCurrency(l.amount)}
            </span>
          </li>
        ))}
        <li className="flex items-center justify-between gap-3 py-2.5">
          <span className="text-sm font-semibold text-slate-900 dark:text-white">Líquido</span>
          <span className="text-sm font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{formatCurrency(result.net)}</span>
        </li>
      </ul>

      {result.parcels && result.parcels.length > 1 ? (
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          {result.parcels.map((p) => (
            <div key={p.key} className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{p.label}</p>
              <p className="text-lg font-semibold tabular-nums text-slate-900 dark:text-white">{formatCurrency(p.net)}</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Bruto {formatCurrency(p.gross)}
                {p.deductions > 0 ? ` · descontos ${formatCurrency(p.deductions)}` : ' · sem descontos'}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {result.irrf ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          IR pelo {result.irrf.method === 'simplified' ? 'desconto simplificado' : 'cálculo com deduções legais'} (o mais vantajoso)
          {result.irrf.reduction > 0 ? `, com redução de ${formatCurrency(result.irrf.reduction)} da Lei 15.270/2025` : ''}.
        </p>
      ) : null}

      {result.notes.length ? (
        <ul className="list-disc space-y-1 pl-4 text-xs text-slate-500 dark:text-slate-400">
          {result.notes.map((n) => (
            <li key={n}>{n}</li>
          ))}
        </ul>
      ) : null}
      <p className="text-[11px] text-slate-400 dark:text-slate-500">
        Tabelas de {result.year}: {result.sources.join('; ')}. Simulação; o holerite pode variar alguns centavos.
      </p>
    </div>
  );
}
