'use client';

import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, CheckCircle2, Loader2, Search } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { PLAN_TIER_LABELS } from '@/hooks/use-plan';
import { api, ApiError } from '@/lib/api';
import { cn } from '@/lib/utils';
import type { AdminMonthlyUsage, AdminUsageKind, AdminUsageRow } from '@/types';

type SortKey =
  | 'name'
  | 'plan'
  | 'createdAt'
  | 'lastActivityAt'
  | 'total'
  | AdminUsageKind
  | 'aiMessages'
  | 'aiCreditsUsed'
  | 'spaces'
  | 'onboardingCompleted';

const KIND_COLUMNS: { key: AdminUsageKind; label: string }[] = [
  { key: 'incomes', label: 'Receitas' },
  { key: 'expenses', label: 'Despesas' },
  { key: 'donations', label: 'Doações' },
  { key: 'investments', label: 'Aportes' },
  { key: 'transfers', label: 'Transf.' },
  { key: 'receivables', label: 'A receber' },
];

function currentMonthKey() {
  const now = new Date(Date.now() - 3 * 3600_000); // Brasília
  return `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
}

const dateFmt = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Sao_Paulo', day: '2-digit', month: '2-digit', year: '2-digit' });
const fmtDate = (iso: string | null) => (iso ? dateFmt.format(new Date(iso)) : '—');

function sortValue(row: AdminUsageRow, key: SortKey): number | string {
  switch (key) {
    case 'name':
      return row.name.toLocaleLowerCase('pt-BR');
    case 'plan':
      return PLAN_TIER_LABELS[row.plan] ?? row.plan;
    case 'createdAt':
      return new Date(row.createdAt).getTime();
    case 'lastActivityAt':
      return row.lastActivityAt ? new Date(row.lastActivityAt).getTime() : 0;
    case 'onboardingCompleted':
      return row.onboardingCompleted ? 1 : 0;
    case 'total':
    case 'aiMessages':
    case 'aiCreditsUsed':
    case 'spaces':
      return row[key];
    default:
      return row.counts[key];
  }
}

type SortState = { key: SortKey; dir: 'asc' | 'desc' };

function Th({ k, label, className, sort, onSort }: { k: SortKey; label: string; className?: string; sort: SortState; onSort: (k: SortKey) => void }) {
  return (
    <th className={cn('whitespace-nowrap px-2 py-2 font-medium', className)} aria-sort={sort.key === k ? (sort.dir === 'asc' ? 'ascending' : 'descending') : undefined}>
      <button type="button" onClick={() => onSort(k)} className="inline-flex min-h-8 cursor-pointer items-center gap-1 hover:text-slate-900 dark:hover:text-white">
        {label}
        {sort.key === k && (sort.dir === 'asc' ? <ArrowUp className="h-3 w-3" /> : <ArrowDown className="h-3 w-3" />)}
      </button>
    </th>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-slate-200 p-3 dark:border-white/[0.08]">
      <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
      <p className="mt-1 text-xl font-bold tabular-nums">{value}</p>
    </div>
  );
}

/** Uso mensal por usuário (só admins): lançamentos criados no mês, IA, espaços e onboarding. */
export function MonthlyUsageCard() {
  const [month, setMonth] = useState(currentMonthKey);
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<SortState>({ key: 'total', dir: 'desc' });

  const { data, isPending, isFetching, error } = useQuery({
    queryKey: ['admin', 'usage', month],
    queryFn: () => api.get<AdminMonthlyUsage>(`/admin/usage?month=${encodeURIComponent(month)}`),
    enabled: /^\d{4}-\d{2}$/.test(month),
  });

  const rows = useMemo(() => {
    const term = q.trim().toLocaleLowerCase('pt-BR');
    const list = (data?.rows ?? []).filter(
      (r) => !term || r.name.toLocaleLowerCase('pt-BR').includes(term) || r.email.toLowerCase().includes(term),
    );
    const mult = sort.dir === 'asc' ? 1 : -1;
    return [...list].sort((a, b) => {
      const va = sortValue(a, sort.key);
      const vb = sortValue(b, sort.key);
      const cmp = typeof va === 'string' && typeof vb === 'string' ? va.localeCompare(vb, 'pt-BR') : Number(va) - Number(vb);
      return cmp * mult || b.total - a.total || a.name.localeCompare(b.name, 'pt-BR');
    });
  }, [data, q, sort]);

  const toggleSort = (key: SortKey) =>
    setSort((s) =>
      s.key === key ? { key, dir: s.dir === 'asc' ? 'desc' : 'asc' } : { key, dir: key === 'name' || key === 'plan' ? 'asc' : 'desc' },
    );

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-base">
          Uso mensal por usuário
          {isFetching && !isPending && <Loader2 className="h-4 w-4 animate-spin text-slate-400" />}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="space-y-1">
            <Label htmlFor="usage-month">Mês</Label>
            <Input id="usage-month" type="month" value={month} max={currentMonthKey()} onChange={(e) => setMonth(e.target.value)} className="w-44" />
          </div>
          <div className="min-w-0 flex-1 space-y-1 sm:max-w-xs">
            <Label htmlFor="usage-search">Buscar</Label>
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input id="usage-search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nome ou e-mail" className="pl-9" />
            </div>
          </div>
        </div>

        {error && <p className="text-sm text-red-500">{error instanceof ApiError ? error.message : 'Erro ao carregar.'}</p>}
        {isPending && !error && <p className="text-sm text-slate-500">Carregando…</p>}

        {data && (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Stat label="Ativos no mês" value={`${data.summary.activeUsers} de ${data.summary.users}`} />
              <Stat label="Lançamentos no mês" value={data.summary.totalEntries.toLocaleString('pt-BR')} />
              <Stat label="Despesas" value={data.summary.byKind.expenses.toLocaleString('pt-BR')} />
              <Stat label="Receitas" value={data.summary.byKind.incomes.toLocaleString('pt-BR')} />
            </div>

            <div className="-mx-1 overflow-x-auto px-1 scrollbar-thin">
              <table className="w-full min-w-[1100px] text-left text-sm">
                <thead className="border-b border-slate-200 text-xs text-slate-500 dark:border-white/[0.08] dark:text-slate-400">
                  <tr>
                    <Th k="name" label="Usuário" sort={sort} onSort={toggleSort} />
                    <Th k="plan" label="Plano" sort={sort} onSort={toggleSort} />
                    <Th k="createdAt" label="Cadastro" sort={sort} onSort={toggleSort} />
                    <Th k="lastActivityAt" label="Última atividade" sort={sort} onSort={toggleSort} />
                    <Th k="total" label="Total" className="text-right" sort={sort} onSort={toggleSort} />
                    {KIND_COLUMNS.map((c) => (
                      <Th key={c.key} k={c.key} label={c.label} className="text-right" sort={sort} onSort={toggleSort} />
                    ))}
                    <Th k="aiMessages" label="Msgs IA" className="text-right" sort={sort} onSort={toggleSort} />
                    <Th k="aiCreditsUsed" label="Créditos IA" className="text-right" sort={sort} onSort={toggleSort} />
                    <Th k="spaces" label="Espaços" className="text-right" sort={sort} onSort={toggleSort} />
                    <Th k="onboardingCompleted" label="Onboarding" sort={sort} onSort={toggleSort} />
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={15} className="py-6 text-center text-slate-500">Nenhum usuário encontrado.</td>
                    </tr>
                  )}
                  {rows.map((r) => (
                    <tr key={r.id} className={cn(r.total === 0 && 'text-slate-400 dark:text-slate-500')}>
                      <td className="max-w-[240px] px-2 py-2">
                        <p className="truncate font-medium">{r.name}</p>
                        <p className="truncate text-xs text-slate-500 dark:text-slate-400">{r.email}</p>
                      </td>
                      <td className="whitespace-nowrap px-2 py-2">{PLAN_TIER_LABELS[r.plan] ?? r.plan}</td>
                      <td className="whitespace-nowrap px-2 py-2 tabular-nums">{fmtDate(r.createdAt)}</td>
                      <td className="whitespace-nowrap px-2 py-2 tabular-nums">{fmtDate(r.lastActivityAt)}</td>
                      <td className="px-2 py-2 text-right font-semibold tabular-nums">{r.total}</td>
                      {KIND_COLUMNS.map((c) => (
                        <td key={c.key} className="px-2 py-2 text-right tabular-nums">{r.counts[c.key]}</td>
                      ))}
                      <td className="px-2 py-2 text-right tabular-nums">{r.aiMessages}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{r.aiCreditsUsed}</td>
                      <td className="px-2 py-2 text-right tabular-nums">{r.spaces}</td>
                      <td className="px-2 py-2">
                        {r.onboardingCompleted ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" aria-label="Concluído" />
                        ) : (
                          <span className="text-xs text-slate-400">Não</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Lançamentos criados no mês (horário de Brasília), somando todos os espaços. Inclui os gerados automaticamente na abertura do mês.
            </p>
          </>
        )}
      </CardContent>
    </Card>
  );
}
