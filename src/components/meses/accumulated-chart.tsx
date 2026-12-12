'use client';

import { useEffect, useRef, useState } from 'react';
import { areValuesHidden } from '@/lib/privacy';
import type { OverviewMonth } from '@/hooks/use-months-overview';

const SHORT_MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function shortMonthLabel(year: number, month: number) {
  return `${SHORT_MONTHS[month - 1]}/${String(year).slice(2)}`;
}

/** Valor curto para o gráfico: "−R$ 354", "R$ 8,7 mil". */
export function compactCurrency(value: number) {
  if (areValuesHidden()) return '••••';
  const abs = Math.abs(value);
  const sign = value < 0 ? '−' : '';
  if (abs >= 10000) return `${sign}R$ ${(abs / 1000).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} mil`;
  return `${sign}R$ ${abs.toLocaleString('pt-BR', { maximumFractionDigits: 0 })}`;
}

const HEIGHT = 168;
const PAD = { top: 14, right: 10, bottom: 24, left: 10 };

/** Largura do elemento, acompanhando o redimensionamento. */
function useWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

/**
 * Linha da sobra acumulada, do mês de hoje em diante.
 * Cheia nos meses que já existem (lançados); tracejada e mais clara na previsão. O ponto mais baixo fica
 * vermelho quando passa de zero para baixo, e os losangos no eixo marcam as parcelas que terminam.
 */
export function AccumulatedChart({ months }: { months: OverviewMonth[] }) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const values = months.map((m) => m.accumulated ?? 0);
  const min = Math.min(0, ...values);
  const max = Math.max(0, ...values);
  const span = max - min || 1;
  const innerW = Math.max(0, width - PAD.left - PAD.right);
  const innerH = HEIGHT - PAD.top - PAD.bottom;
  const x = (i: number) => PAD.left + (months.length > 1 ? (i / (months.length - 1)) * innerW : innerW / 2);
  const y = (v: number) => PAD.top + ((max - v) / span) * innerH;
  const axisY = HEIGHT - PAD.bottom;

  const points = values.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`);
  // Último mês que já existe: até ele a linha é cheia.
  const lastReal = months.reduce((acc, m, i) => (m.monthId ? i : acc), -1);
  const solid = lastReal >= 1 ? points.slice(0, lastReal + 1) : [];
  const dashed = points.slice(Math.max(0, lastReal));
  const area = points.length ? `M${points.join(' L')} L${x(values.length - 1).toFixed(1)},${axisY} L${x(0).toFixed(1)},${axisY} Z` : '';
  const lowest = values.indexOf(Math.min(...values));
  const showLowest = values[lowest] < 0;
  const step = months.length > 8 ? 2 : 1;
  const first = months[0];
  const last = months[months.length - 1];
  const label = first && last
    ? `Sobra acumulada de ${shortMonthLabel(first.year, first.month)} a ${shortMonthLabel(last.year, last.month)}: começa em ${compactCurrency(values[0])}, ${showLowest ? `chega a ${compactCurrency(values[lowest])} em ${shortMonthLabel(months[lowest].year, months[lowest].month)} e ` : ''}termina em ${compactCurrency(values[values.length - 1])}.`
    : 'Sobra acumulada';

  return (
    <div ref={ref} className="w-full">
      {width > 0 && (
        <svg width={width} height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} role="img" aria-label={label} className="block overflow-visible">
          <defs>
            <linearGradient id="meses-area" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#03b6e6" stopOpacity="0.2" />
              <stop offset="1" stopColor="#03b6e6" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d={area} fill="url(#meses-area)" />
          <line x1={0} x2={width} y1={y(0)} y2={y(0)} className="stroke-slate-300 dark:stroke-white/20" strokeDasharray="2 3" />
          {min < 0 && (
            <text x={width} y={y(0) - 4} textAnchor="end" className="fill-slate-500 text-[10px] dark:fill-slate-400">R$ 0</text>
          )}
          {solid.length > 1 && (
            <polyline points={solid.join(' ')} fill="none" className="stroke-brand-600 dark:stroke-brand-400" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" />
          )}
          {dashed.length > 1 && (
            <polyline points={dashed.join(' ')} fill="none" className="stroke-brand-400/80" strokeWidth={2} strokeDasharray="5 4" strokeLinecap="round" />
          )}
          {showLowest && (
            <>
              <circle cx={x(lowest)} cy={y(values[lowest])} r={4} className="fill-red-600 stroke-white dark:stroke-slate-900" strokeWidth={1.5} />
              <text
                x={x(lowest) + (lowest > months.length / 2 ? -7 : 7)}
                y={y(values[lowest]) + 14}
                textAnchor={lowest > months.length / 2 ? 'end' : 'start'}
                className="fill-red-700 text-[10px] font-semibold tabular-nums dark:fill-red-400"
              >
                {compactCurrency(values[lowest])}
              </text>
            </>
          )}
          {values.length > 0 && (
            <circle cx={x(values.length - 1)} cy={y(values[values.length - 1])} r={4.5} className="fill-brand-600 stroke-white dark:stroke-slate-900" strokeWidth={2} />
          )}
          {months.map((m, i) =>
            m.endings.length > 0 ? (
              <rect
                key={`end-${m.year}-${m.month}`}
                x={x(i) - 3}
                y={axisY - 3}
                width={6}
                height={6}
                rx={1}
                transform={`rotate(45 ${x(i)} ${axisY})`}
                className="fill-brand-green-600"
              >
                <title>{`Última parcela: ${m.endings.map((e) => e.name).join(', ')}`}</title>
              </rect>
            ) : null,
          )}
          {months.map((m, i) =>
            i === months.length - 1 || (i % step === 0 && months.length - 1 - i >= step) ? (
              <text
                key={`lbl-${m.year}-${m.month}`}
                x={i === 0 ? x(i) - PAD.left + 2 : i === months.length - 1 ? x(i) + PAD.right - 2 : x(i)}
                y={HEIGHT - 6}
                textAnchor={i === 0 ? 'start' : i === months.length - 1 ? 'end' : 'middle'}
                className="fill-slate-500 text-[10.5px] dark:fill-slate-400"
              >
                {SHORT_MONTHS[m.month - 1]}
              </text>
            ) : null,
          )}
        </svg>
      )}
      {width === 0 && <div style={{ height: HEIGHT }} />}
    </div>
  );
}
