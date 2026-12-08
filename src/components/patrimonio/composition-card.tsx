import { CreditCard, Home, Landmark, PiggyBank, ShoppingBag } from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { cn, formatCurrency } from '@/lib/utils';
import type { NetWorthData } from '@/types';

type Part = { key: string; label: string; value: number; icon: LucideIcon; bar: string; chip: string };

function Group({ title, total, parts, totalClass }: { title: string; total: number; parts: Part[]; totalClass?: string }) {
  const visible = parts.filter((part) => part.value > 0.004);
  return (
    <div className="min-w-0 space-y-3">
      <div>
        <p className="text-[11px] font-medium uppercase tracking-wide text-slate-400">{title}</p>
        <p className={cn('text-xl font-bold tracking-tight tabular-nums', totalClass)}>{formatCurrency(total)}</p>
      </div>
      <div className="flex h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" role="img" aria-label={`Composição de ${title.toLowerCase()}`}>
        {visible.map((part) => (
          <div key={part.key} className={part.bar} style={{ width: `${(part.value / total) * 100}%` }} />
        ))}
      </div>
      {visible.length === 0 ? (
        <p className="text-sm text-slate-400">Nada por aqui.</p>
      ) : (
        <ul className="space-y-2">
          {visible.map((part) => (
            <li key={part.key} className="flex items-center justify-between gap-3">
              <span className="flex min-w-0 items-center gap-2.5">
                <span className={cn('icon-chip h-8 w-8 shrink-0', part.chip)}>
                  <part.icon className="h-4 w-4" />
                </span>
                <span className="truncate text-sm font-medium">{part.label}</span>
              </span>
              <span className="flex shrink-0 items-baseline gap-2 tabular-nums">
                <span className="text-sm font-semibold">{formatCurrency(part.value)}</span>
                <span className="w-9 text-right text-xs text-slate-400">{Math.round((part.value / total) * 100)}%</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Do que é feito o patrimônio: contas e investimentos de um lado, dívidas do outro. */
export function CompositionCard({ current }: { current: NetWorthData['current'] }) {
  const assets: Part[] = [
    { key: 'accounts', label: 'Contas', value: current.accounts, icon: Landmark, bar: 'bg-brand-green-500', chip: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
    { key: 'investments', label: 'Investimentos', value: current.investments, icon: PiggyBank, bar: 'bg-sky-500', chip: 'bg-sky-50 text-sky-700 dark:bg-sky-500/15 dark:text-sky-300' },
  ];
  const debts: Part[] = [
    { key: 'financing', label: 'Financiamentos', value: current.financingDebt, icon: Home, bar: 'bg-red-500', chip: 'bg-red-50 text-red-700 dark:bg-red-500/15 dark:text-red-300' },
    { key: 'installments', label: 'Parcelamentos', value: current.installmentDebt, icon: ShoppingBag, bar: 'bg-orange-500', chip: 'bg-orange-50 text-orange-700 dark:bg-orange-500/15 dark:text-orange-300' },
    { key: 'card', label: 'Fatura do cartão', value: current.cardDebt, icon: CreditCard, bar: 'bg-amber-500', chip: 'bg-amber-50 text-amber-700 dark:bg-amber-500/15 dark:text-amber-300' },
  ];
  return (
    <Card className="grid gap-6 p-4 sm:p-5 md:grid-cols-2 md:gap-8">
      <Group title="Ativos" total={current.assets} parts={assets} totalClass="text-brand-green-700 dark:text-brand-green-400" />
      <Group title="Dívidas" total={current.debts} parts={debts} totalClass={current.debts > 0.004 ? 'text-red-600 dark:text-red-400' : undefined} />
    </Card>
  );
}
