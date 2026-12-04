import { useId } from 'react';
import type { ReactNode } from 'react';
import { STATUS_STYLE, type BudgetStatus } from '@/lib/category-visuals';
import { cn } from '@/lib/utils';

/** Anel de progresso com degradê pelo estado (ok / atenção / estourou). O centro leva o texto que vier. */
export function ProgressRing({
  percent,
  status,
  size = 72,
  stroke = 8,
  children,
  className,
  gradient,
}: {
  /** Pode passar de 100: o anel enche e o texto mostra o valor real. */
  percent: number;
  status: BudgetStatus;
  size?: number;
  stroke?: number;
  children?: ReactNode;
  className?: string;
  /** Cores do degradê, quando não for o do estado. */
  gradient?: [string, string];
}) {
  const id = useId();
  const style = STATUS_STYLE[status];
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(percent, 100));
  const dash = (clamped / 100) * circumference;

  return (
    <div className={cn('relative shrink-0', className)} style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90" aria-hidden>
        <defs>
          <linearGradient id={id} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={gradient?.[0] ?? style.from} />
            <stop offset="100%" stopColor={gradient?.[1] ?? style.to} />
          </linearGradient>
        </defs>
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          fill="none"
          strokeWidth={stroke}
          className="stroke-slate-200/80 dark:stroke-white/10"
          strokeDasharray={status === 'none' ? '3 6' : undefined}
          strokeLinecap="round"
        />
        {status !== 'none' && clamped > 0 && (
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            strokeWidth={stroke}
            stroke={`url(#${id})`}
            strokeLinecap="round"
            strokeDasharray={`${dash} ${circumference - dash}`}
            style={{ transition: 'stroke-dasharray 600ms ease' }}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">{children}</div>
    </div>
  );
}
