import type { NetWorthChange, NetWorthPoint } from '@/types';
import { formatMonthShort } from '@/lib/utils';
import { areValuesHidden } from '@/lib/privacy';

const compact = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL', notation: 'compact', maximumFractionDigits: 1 });

/** Valor curto para eixos de gráfico: "R$ 12 mil". */
export function formatCompactCurrency(value: number): string {
  if (areValuesHidden()) return 'R$ •••';
  return compact.format(value);
}

/** "+12,3%" / "−4,0%" (percentual de variação). */
export function formatPercent(value: number): string {
  const text = Math.abs(value).toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return `${value < 0 ? '−' : '+'}${text}%`;
}

export function changeLabel(change: NetWorthChange): string {
  return change.months === 12 ? '12 meses' : change.months === 1 ? 'mês' : `${change.months} meses`;
}

export type NetWorthChartRow = {
  label: string;
  netWorth: number;
  /** Trecho exato da linha (null nos meses estimados). */
  exact: number | null;
  /** Trecho estimado da linha; emenda no primeiro mês exato para a linha não ficar quebrada. */
  estimated: number | null;
  assets: number;
  debts: number;
  isEstimated: boolean;
};

/** Linhas do gráfico: separa o trecho exato do estimado (tracejado). */
export function toChartRows(series: NetWorthPoint[]): NetWorthChartRow[] {
  return series.map((point, index) => {
    const previousEstimated = index > 0 && series[index - 1].estimated;
    return {
      label: formatMonthShort(point.year, point.month),
      netWorth: point.netWorth,
      exact: point.estimated ? null : point.netWorth,
      estimated: point.estimated || previousEstimated ? point.netWorth : null,
      assets: point.assets,
      debts: point.debts,
      isEstimated: point.estimated,
    };
  });
}
