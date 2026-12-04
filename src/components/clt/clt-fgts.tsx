'use client';

import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { CHART_AXIS_TICK_FILL, CHART_TOOLTIP_STYLE } from '@/components/reports/chart-utils';
import { formatCurrency } from '@/lib/utils';
import type { CltFgts, CltFgtsProjection } from '@/lib/clt-simulations';

const SHORT_MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** `2026-03` → `mar/26`. */
function monthLabel(month: string) {
  const [y, m] = month.split('-').map(Number);
  return `${SHORT_MONTHS[m - 1]}/${String(y).slice(2)}`;
}

function Stat({ label, value, tone }: { label: string; value: string; tone?: 'green' }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-white/10">
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">{label}</p>
      <p className={tone === 'green' ? 'text-lg font-semibold tabular-nums text-emerald-700 dark:text-emerald-300' : 'text-lg font-semibold tabular-nums text-slate-900 dark:text-white'}>{value}</p>
    </div>
  );
}

function Projection({ p }: { p: CltFgtsProjection }) {
  const data = p.rows.map((r) => ({ label: monthLabel(r.month), balance: r.balance }));
  const pct = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 4 });
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <Stat label={`Saldo em ${monthLabel(p.rows[p.rows.length - 1].month)}`} value={formatCurrency(p.finalBalance)} tone="green" />
        <Stat label="Depósitos" value={formatCurrency(p.totalDeposits)} />
        <Stat label="Rendimento" value={formatCurrency(p.totalYield)} />
        <Stat label="Sacado" value={formatCurrency(p.totalWithdrawn)} />
      </div>

      {p.birthday.enabled && p.birthday.withdrawals.length > 0 ? (
        <ul className="space-y-1.5">
          {p.birthday.withdrawals.map((w) => (
            <li key={w.month} className="rounded-xl bg-emerald-50 p-3 text-sm dark:bg-emerald-500/10">
              <p className="font-medium text-emerald-900 dark:text-emerald-100">
                Saque-aniversário em {monthLabel(w.month)}: {formatCurrency(w.amount)}
              </p>
              <p className="text-xs text-emerald-800/80 dark:text-emerald-200/80">
                Saldo {formatCurrency(w.balanceBefore)} × {pct(w.ratePercent)}%{w.addition > 0 ? ` + ${formatCurrency(w.addition)}` : ''} · saldo depois do saque {formatCurrency(w.balanceAfter)}
              </p>
            </li>
          ))}
        </ul>
      ) : null}
      {p.birthday.enabled && p.birthday.withdrawals.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400">O mês de aniversário não cai no período da projeção, ou o saldo ainda é zero; por isso não há saque.</p>
      ) : null}

      <div className="h-52 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
            <defs>
              <linearGradient id="fgtsGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#22bd7b" stopOpacity={0.35} />
                <stop offset="95%" stopColor="#22bd7b" stopOpacity={0.02} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" className="stroke-slate-200 dark:stroke-slate-800" />
            <XAxis dataKey="label" tick={{ fontSize: 10, fill: CHART_AXIS_TICK_FILL }} axisLine={false} tickLine={false} minTickGap={16} />
            <YAxis tickFormatter={(v) => formatCurrency(Number(v))} tick={{ fontSize: 10, fill: CHART_AXIS_TICK_FILL }} width={84} axisLine={false} tickLine={false} />
            <Tooltip {...CHART_TOOLTIP_STYLE} formatter={(v) => [formatCurrency(Number(v)), 'Saldo do FGTS']} />
            <Area type="monotone" dataKey="balance" stroke="#22bd7b" strokeWidth={2} fill="url(#fgtsGradient)" />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <details className="group rounded-xl border border-slate-200 dark:border-white/10">
        <summary className="cursor-pointer select-none px-3 py-2.5 text-sm font-medium text-slate-700 dark:text-slate-200">Evolução mês a mês</summary>
        <div className="overflow-x-auto px-3 pb-3">
          <table className="w-full min-w-[420px] text-xs tabular-nums">
            <thead>
              <tr className="text-left text-slate-500 dark:text-slate-400">
                <th className="py-1.5 pr-2 font-medium">Mês</th>
                <th className="py-1.5 pr-2 text-right font-medium">Depósito</th>
                <th className="py-1.5 pr-2 text-right font-medium">Rendimento</th>
                <th className="py-1.5 pr-2 text-right font-medium">Saque</th>
                <th className="py-1.5 text-right font-medium">Saldo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {p.rows.map((r) => (
                <tr key={r.month} className="text-slate-800 dark:text-slate-100">
                  <td className="py-1.5 pr-2">{monthLabel(r.month)}</td>
                  <td className="py-1.5 pr-2 text-right">{formatCurrency(r.deposit)}</td>
                  <td className="py-1.5 pr-2 text-right">{formatCurrency(r.yield)}</td>
                  <td className="py-1.5 pr-2 text-right">{r.withdrawal > 0 ? `− ${formatCurrency(r.withdrawal)}` : '—'}</td>
                  <td className="py-1.5 text-right font-medium">{formatCurrency(r.balance)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <ul className="list-disc space-y-1 pl-4 text-xs text-slate-500 dark:text-slate-400">
        <li>
          Rendimento de {pct(p.annualInterestPercent)}% ao ano + TR (assumida em {pct(p.trMonthlyPercent)}% ao mês), capitalizado por mês: {pct(p.monthlyYieldPercent)}% ao mês. A distribuição anual de
          lucros do FGTS não entra.
        </li>
        <li>Salário constante no período e depósito creditado no fim de cada mês; 13º depositado em dezembro. Na prática o depósito entra até o dia 20 do mês seguinte.</li>
        <li>O saque-aniversário usa a tabela da Caixa sobre o saldo no início do mês de aniversário. Com ele ativo, numa demissão sem justa causa só a multa de 40% é liberada, não o saldo.</li>
      </ul>
    </div>
  );
}

export function CltFgtsCard({ fgts }: { fgts: CltFgts }) {
  return (
    <div className="space-y-3 rounded-xl border border-slate-200 p-4 dark:border-white/10">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-semibold text-slate-900 dark:text-white">{fgts.label}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">Depositado pelo empregador sobre {formatCurrency(fgts.base)}. Não sai do seu líquido.</p>
        </div>
        <span className="shrink-0 text-lg font-semibold tabular-nums text-emerald-700 dark:text-emerald-300">{formatCurrency(fgts.deposit)}</span>
      </div>
      {fgts.projection ? <Projection p={fgts.projection} /> : null}
      {fgts.projection ? <p className="text-[11px] text-slate-400 dark:text-slate-500">Fonte: Lei 8.036/1990 e tabela do saque-aniversário da Caixa. Simulação.</p> : null}
    </div>
  );
}
