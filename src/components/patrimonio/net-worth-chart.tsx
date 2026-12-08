'use client';

import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatCurrency } from '@/lib/utils';
import { formatCompactCurrency, type NetWorthChartRow } from '@/lib/net-worth';
import { BRAND_CYAN, BRAND_GREEN, CHART_AXIS_TICK_FILL } from '@/components/reports/chart-utils';

const RED = '#ef4444';

function ChartTooltip({
  active,
  label,
  payloadRow,
  lines,
}: {
  active?: boolean;
  label?: string | number;
  payloadRow?: NetWorthChartRow;
  lines: Array<{ key: 'netWorth' | 'assets' | 'debts'; label: string; color: string }>;
}) {
  if (!active || !payloadRow) return null;
  return (
    <div className="rounded-xl border border-white/10 bg-slate-900/80 px-3.5 py-2.5 text-sm text-slate-100 shadow-xl backdrop-blur-xl">
      <p className="mb-1 font-bold text-white">
        {label}
        {payloadRow.isEstimated && <span className="ml-2 text-[11px] font-medium text-amber-300">estimado</span>}
      </p>
      <ul className="space-y-0.5">
        {lines.map((line) => (
          <li key={line.key} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5">
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: line.color }} />
              {line.label}
            </span>
            <span className="font-semibold tabular-nums">{formatCurrency(payloadRow[line.key])}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const AXIS = { tick: { fontSize: 11, fill: CHART_AXIS_TICK_FILL }, axisLine: false, tickLine: false } as const;

function xInterval(count: number) {
  return count > 18 ? Math.ceil(count / 9) - 1 : count > 9 ? 1 : 0;
}

/** Patrimônio líquido ao longo do tempo: área com o trecho estimado tracejado. */
export function NetWorthAreaChart({ rows, height = 'h-64 sm:h-72' }: { rows: NetWorthChartRow[]; height?: string }) {
  const hasNegative = rows.some((r) => r.netWorth < 0);
  return (
    <div className={`w-full ${height}`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="nwFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={BRAND_CYAN} stopOpacity={0.35} />
              <stop offset="100%" stopColor={BRAND_CYAN} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="rgba(148,163,184,0.15)" />
          <XAxis dataKey="label" interval={xInterval(rows.length)} {...AXIS} />
          <YAxis tickFormatter={formatCompactCurrency} width={72} {...AXIS} />
          {hasNegative && <ReferenceLine y={0} stroke="rgba(148,163,184,0.5)" strokeDasharray="3 3" />}
          <Tooltip
            cursor={{ stroke: 'rgba(148,163,184,0.4)' }}
            content={(props) => (
              <ChartTooltip
                active={props.active}
                label={props.label}
                payloadRow={props.payload?.[0]?.payload as NetWorthChartRow | undefined}
                lines={[{ key: 'netWorth', label: 'Patrimônio', color: BRAND_CYAN }]}
              />
            )}
          />
          <Area type="monotone" dataKey="exact" stroke={BRAND_CYAN} strokeWidth={2.5} fill="url(#nwFill)" connectNulls={false} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          <Area type="monotone" dataKey="estimated" stroke={BRAND_CYAN} strokeWidth={2.5} strokeDasharray="6 5" fill="url(#nwFill)" fillOpacity={0.55} connectNulls={false} dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Ativos e dívidas lado a lado, em áreas separadas. */
export function AssetsDebtsChart({ rows, height = 'h-56 sm:h-64' }: { rows: NetWorthChartRow[]; height?: string }) {
  return (
    <div className={`w-full ${height}`}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="assetsFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={BRAND_GREEN} stopOpacity={0.3} />
              <stop offset="100%" stopColor={BRAND_GREEN} stopOpacity={0.02} />
            </linearGradient>
            <linearGradient id="debtsFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={RED} stopOpacity={0.28} />
              <stop offset="100%" stopColor={RED} stopOpacity={0.02} />
            </linearGradient>
          </defs>
          <CartesianGrid vertical={false} stroke="rgba(148,163,184,0.15)" />
          <XAxis dataKey="label" interval={xInterval(rows.length)} {...AXIS} />
          <YAxis tickFormatter={formatCompactCurrency} width={72} {...AXIS} />
          <Tooltip
            cursor={{ stroke: 'rgba(148,163,184,0.4)' }}
            content={(props) => (
              <ChartTooltip
                active={props.active}
                label={props.label}
                payloadRow={props.payload?.[0]?.payload as NetWorthChartRow | undefined}
                lines={[
                  { key: 'assets', label: 'Ativos', color: BRAND_GREEN },
                  { key: 'debts', label: 'Dívidas', color: RED },
                ]}
              />
            )}
          />
          <Area type="monotone" dataKey="assets" stroke={BRAND_GREEN} strokeWidth={2.25} fill="url(#assetsFill)" dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
          <Area type="monotone" dataKey="debts" stroke={RED} strokeWidth={2.25} fill="url(#debtsFill)" dot={false} activeDot={{ r: 4 }} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/** Miniatura do patrimônio para o card do resumo (sem eixos). */
export function NetWorthSparkline({ rows }: { rows: NetWorthChartRow[] }) {
  return (
    <div className="h-12 w-28 shrink-0 sm:w-36" aria-hidden>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={rows} margin={{ top: 4, right: 0, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id="nwSpark" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={BRAND_CYAN} stopOpacity={0.4} />
              <stop offset="100%" stopColor={BRAND_CYAN} stopOpacity={0} />
            </linearGradient>
          </defs>
          <YAxis hide domain={['dataMin', 'dataMax']} />
          <Area type="monotone" dataKey="netWorth" stroke={BRAND_CYAN} strokeWidth={2} fill="url(#nwSpark)" dot={false} isAnimationActive={false} />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
