'use client';

import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ChevronDown, Landmark } from 'lucide-react';
import { api } from '@/lib/api';
import { cn, formatCurrency } from '@/lib/utils';
import { useOpenFinance } from '@/hooks/use-auth';
import { Card, CardContent } from '@/components/ui/card';

export type OpenFinanceHolding = {
  id: string;
  name: string;
  type: string | null;
  subtype: string | null;
  balance: number;
  quantity: number | null;
  currencyCode: string;
  institution: string | null;
  updatedAt: string;
};

function formatUpdated(value: string) {
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}

/**
 * Carteira lida do banco. Não entra nos aportes do mês.
 * Fica recolhida numa linha só (total e quantidade de posições) para não poluir a tela;
 * posições zeradas não aparecem.
 */
export function ConnectedHoldingsCard() {
  const canUse = useOpenFinance();
  const [open, setOpen] = useState(false);
  const { data, error } = useQuery({
    queryKey: ['open-finance-holdings'],
    queryFn: () => api.get<OpenFinanceHolding[]>('/open-finance/holdings'),
    enabled: canUse,
    retry: false,
  });

  if (!canUse || error || !data) return null;
  const rows = data.filter((row) => Math.abs(row.balance) >= 0.01);
  if (!rows.length) return null;

  const total = rows.reduce((sum, row) => sum + row.balance, 0);
  const updatedAt = data.map((row) => row.updatedAt).sort().at(-1);

  return (
    <Card>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm sm:px-6"
      >
        <span className="flex min-w-0 items-center gap-2">
          <Landmark className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
          <span className="truncate font-medium text-slate-900 dark:text-white">Carteira no banco</span>
          <span className="shrink-0 text-xs text-slate-400">
            {rows.length} {rows.length === 1 ? 'posição' : 'posições'}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-2">
          <span className="font-semibold tabular-nums">{formatCurrency(total)}</span>
          <ChevronDown className={cn('h-4 w-4 text-slate-400 transition-transform', open && 'rotate-180')} aria-hidden />
        </span>
      </button>
      {open && (
        <CardContent className="pt-0">
          <p className="pb-1 text-xs text-slate-500">
            Lido do Open Finance, não vira aporte do mês.
            {updatedAt ? ` Atualizado em ${formatUpdated(updatedAt)}.` : ''}
          </p>
          <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
            {rows.map((row) => (
              <li key={row.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-slate-900 dark:text-white">{row.name}</p>
                  <p className="truncate text-xs text-slate-400">
                    {[row.institution, row.subtype || row.type].filter(Boolean).join(' · ')}
                  </p>
                </div>
                <p className="shrink-0 font-semibold tabular-nums">{formatCurrency(row.balance)}</p>
              </li>
            ))}
          </ul>
        </CardContent>
      )}
    </Card>
  );
}
