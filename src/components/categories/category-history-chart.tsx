'use client';

import { Bar, BarChart, Cell, ReferenceLine, ResponsiveContainer, Tooltip, XAxis } from 'recharts';
import { CHART_AXIS_TICK_FILL, CHART_TOOLTIP_STYLE } from '@/components/reports/chart-utils';
import { cn, formatCurrency } from '@/lib/utils';
import type { CategoryHistoryPoint } from '@/types';

const MONTH_TICK = new Intl.DateTimeFormat('pt-BR', { month: 'short' });

function monthTick(year: number, month: number) {
  return MONTH_TICK.format(new Date(year, month - 1, 1)).replace('.', '');
}

type HistoryPoint = { label: string; spent: number; limit: number; current: boolean };

function HistoryTooltip({
  active,
  payload,
  isIncome,
}: {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: HistoryPoint }>;
  isIncome?: boolean;
}) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div style={CHART_TOOLTIP_STYLE.contentStyle}>
      <p style={CHART_TOOLTIP_STYLE.labelStyle}>
        {point.label}
        {point.current ? ' · este mês' : ''}
      </p>
      <p style={CHART_TOOLTIP_STYLE.itemStyle} className="tabular-nums">
        {formatCurrency(point.spent)}
      </p>
      {!isIncome && point.limit > 0 && (
        <p className="mt-0.5 text-xs text-slate-300 tabular-nums">limite {formatCurrency(point.limit)}</p>
      )}
    </div>
  );
}

/** Barras verticais dos últimos meses, com o mês atual em destaque e a linha do limite. */
export function CategoryHistoryChart({
  history,
  isIncome,
  color,
  className,
}: {
  history: CategoryHistoryPoint[];
  isIncome: boolean;
  color: string;
  className?: string;
}) {
  if (history.length === 0) return null;
  const currentId = history[history.length - 1]?.monthId;
  const currentLimit = history[history.length - 1]?.limit ?? 0;
  const showLimit = !isIncome && currentLimit > 0;
  const data = history.map((point) => ({
    ...point,
    tick: monthTick(point.year, point.month),
    current: point.monthId === currentId,
  }));

  return (
    <section className={cn('min-w-0', className)}>
      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">Últimos meses</h2>
      <div className="mt-2 h-36 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 8, right: 8, left: 4, bottom: 0 }} barCategoryGap="28%">
            <XAxis
              dataKey="tick"
              tick={{ fontSize: 11, fill: CHART_AXIS_TICK_FILL }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip
              cursor={CHART_TOOLTIP_STYLE.cursor}
              content={(props) => <HistoryTooltip {...props} isIncome={isIncome} />}
            />
            {showLimit && (
              <ReferenceLine y={currentLimit} stroke={CHART_AXIS_TICK_FILL} strokeDasharray="4 4" strokeWidth={1} />
            )}
            <Bar dataKey="spent" radius={[4, 4, 0, 0]} maxBarSize={36} isAnimationActive={false}>
              {data.map((point) => (
                <Cell
                  key={point.monthId}
                  fill={color}
                  fillOpacity={point.current ? 1 : 0.38}
                />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
}
