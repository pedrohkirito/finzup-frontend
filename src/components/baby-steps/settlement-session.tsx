'use client';

import { useState, type ButtonHTMLAttributes } from 'react';
import Link from 'next/link';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Check, ChevronRight, CreditCard, Heart, Landmark, Receipt, Snowflake, type LucideIcon } from 'lucide-react';
import { api } from '@/lib/api';
import { cn, formatCurrency } from '@/lib/utils';
import { useBabySteps } from '@/hooks/use-baby-steps';
import { useCommitImport } from '@/hooks/use-statement-imports';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { LoadingRegion } from '@/components/layout/page-skeletons';
import { BABY_STEPS_ENABLED } from '@/lib/feature-flags';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Input } from '@/components/ui/input';
import {
  SettlementDetailDialog,
  debtsOverview,
  Stat,
  debtsTone,
  DEBTS_TONE,
  type DetailKey,
  type SettlementDetail,
} from '@/components/baby-steps/settlement-detail-dialog';

type Spend = { categoryId: string | null; categoryName: string; amount: number };
type Split = {
  income: number;
  minimumsPaid: number;
  variableSpent: number;
  titheDue: number;
  tithePaid: number;
  tithePercent: number | null;
  minimums: Array<{ id: string; name: string; due: number; paid: number; target: boolean; remainingBalance?: number; isCard?: boolean }>;
  minimumsDue: number;
  fixedDue: number;
  fixedSpent: number;
  attackPlanned: number;
  attackPaid: number;
  attackRemaining: number;
  attackCapped?: boolean;
  eatenAmount: number;
  targetDebtName: string | null;
  freeToSpend: number;
  eatenBy: Spend[];
  locked: boolean;
};
type PendingLine = { id: string; date: string; name: string; amount: number };
type PendingGroup = { importId: string; accountName: string; count: number; lines: PendingLine[] };
export type SettlementSession = {
  active: boolean;
  monthId: string | null;
  pendingCount: number;
  pending: PendingGroup[];
  split: Split | null;
  detail?: SettlementDetail | null;
};

function dayLabel(iso: string) {
  const [, month, day] = iso.split('-');
  return day && month ? `${day}/${month}` : iso;
}

/** Mesma chave usada pelo card; o resumo dispara em paralelo com o resto da página. */
export function settlementQueryOptions(monthId: string | null) {
  return {
    queryKey: ['settlement', monthId],
    queryFn: () => api.get<SettlementSession>(`/baby-steps/settlement?monthId=${monthId}`),
    enabled: BABY_STEPS_ENABLED && !!monthId,
  };
}

export function SettlementSessionCard({ monthId }: { monthId: string }) {
  const { data: steps } = useBabySteps();
  const queryClient = useQueryClient();
  // O backend já responde "inativo" fora do Passo 2, então não espera o /baby-steps para buscar.
  const { data, isPending } = useQuery(settlementQueryOptions(monthId));

  if (isPending) return steps?.currentKey === 'debt_snowball' ? <SettlementSkeleton /> : null;
  if (!data?.active || !data.split) return null;
  return (
    <div className="card-reveal">
      <SettlementBody monthId={monthId} session={data} onChange={() => queryClient.invalidateQueries({ queryKey: ['settlement', monthId] })} />
    </div>
  );
}

/** Mesmo formato do card pronto (destaque + grade de cards), para o layout não pular. */
function SettlementSkeleton() {
  return (
    <LoadingRegion className="space-y-4" label="Carregando o Passo 2">
      <div className="rounded-[1.25rem] border border-brand-100 bg-gradient-to-br from-brand-50 to-white p-5 sm:p-6 dark:border-white/10 dark:from-brand-500/15 dark:to-white/[0.04]">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-3 h-9 w-44 sm:h-10" />
            <Skeleton className="mt-4 h-4 w-36" />
          </div>
          <Skeleton className="h-9 w-9 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Card key={i} className="p-4 pt-5">
            <Skeleton className="h-9 w-9 rounded-xl" />
            <Skeleton className="mt-3 h-3 w-20" />
            <Skeleton className="mt-2 h-6 w-24" />
          </Card>
        ))}
      </div>
      <div className="flex gap-5">
        <Skeleton className="h-3 w-28" />
        <Skeleton className="h-3 w-32" />
      </div>
    </LoadingRegion>
  );
}

function SettlementBody({
  monthId,
  session,
  onChange,
}: {
  monthId: string;
  session: SettlementSession;
  onChange: () => void;
}) {
  const split = session.split!;
  const commit = useCommitImport();
  const queryClient = useQueryClient();
  const [name, setName] = useState('');
  const [amount, setAmount] = useState(0);
  const [saving, setSaving] = useState(false);
  const [adding, setAdding] = useState(false);
  const [openDetail, setOpenDetail] = useState<DetailKey | null>(null);
  const lock = useMutation({
    mutationFn: () => api.post<{ nextMonthId: string }>('/baby-steps/settlement/lock', { monthId }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['settlement'] });
      onChange();
    },
  });
  const target = split.targetDebtName ?? 'a menor dívida';

  const saveMissing = async () => {
    const trimmed = name.trim();
    if (!trimmed || amount <= 0) return;
    setSaving(true);
    try {
      await api.post(`/months/${monthId}/expenses`, { name: trimmed, amount, notes: 'Fora do extrato' });
      setName('');
      setAmount(0);
      await queryClient.invalidateQueries({ queryKey: ['settlement', monthId] });
      await queryClient.invalidateQueries({ queryKey: ['expenses'] });
      await queryClient.invalidateQueries({ queryKey: ['summary'] });
      await queryClient.invalidateQueries({ queryKey: ['baby-steps'] });
    } finally {
      setSaving(false);
    }
  };

  const points = attentionPoints(split);
  const openPoints = points.filter((point) => !point.done);
  const donePoints = points.filter((point) => point.done);
  const attackEaten = split.eatenAmount > 0.009;
  const pocketSpent = (session.detail?.pocketItems ?? []).reduce((sum, item) => sum + item.amount, 0);

  return (
    <section className="space-y-4">
      <div className="rounded-[1.25rem] border border-brand-100 bg-gradient-to-br from-brand-50 to-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_rgba(15,23,42,0.05)] sm:p-6 dark:border-white/10 dark:from-brand-500/15 dark:to-white/[0.04] dark:shadow-none">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Livre para gastar</p>
            <p
              className={cn(
                'mt-2 truncate text-3xl font-bold tracking-tight sm:text-4xl',
                attackEaten ? 'text-red-500 dark:text-red-400' : 'brand-gradient-text',
              )}
            >
              {formatCurrency(split.freeToSpend)}
            </p>
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">Passo 2 · {target}</p>
            {pocketSpent > 0.009 && (
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Gastos pagos com caixinha ({formatCurrency(pocketSpent)}) não entram aqui.
              </p>
            )}
          </div>
          <div
            className={cn(
              'icon-chip',
              attackEaten
                ? 'bg-red-500/15 text-red-500 dark:bg-red-500/15 dark:text-red-400'
                : 'bg-brand-500/15 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
            )}
          >
            <Snowflake className="h-4 w-4" />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <DebtsCard split={split} onOpen={() => setOpenDetail({ kind: 'debts' })} />
        {openPoints.map((point) => (
          <PointCard key={point.key} point={point} onOpen={() => setOpenDetail(point.detail)} />
        ))}
        {split.eatenBy.length > 0 && (
          <Card
            role="button"
            tabIndex={0}
            onClick={() => setOpenDetail({ kind: 'eaten' })}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                setOpenDetail({ kind: 'eaten' });
              }
            }}
            className="relative col-span-2 cursor-pointer overflow-hidden p-4 pt-5 transition-colors hover:bg-slate-50 xl:col-span-2 dark:hover:bg-white/[0.06]"
          >
            <span className="absolute inset-x-0 top-0 h-[3px] bg-orange-700" />
            <div className="icon-chip bg-orange-700/10 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300">
              <AlertTriangle className="h-4 w-4" />
            </div>
            <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">Gastos que tiraram do extra</p>
            <ul className="mt-2 space-y-1.5">
              {split.eatenBy.map((row) => (
                <li key={`${row.categoryId ?? row.categoryName}`} className="flex items-baseline justify-between gap-3">
                  <span className="truncate text-sm text-slate-600 dark:text-slate-300">{row.categoryName}</span>
                  <span className="shrink-0 text-sm font-semibold tabular-nums text-orange-800 dark:text-orange-300">
                    {formatCurrency(row.amount)}
                  </span>
                </li>
              ))}
            </ul>
          </Card>
        )}
        {session.pending.map((group) => (
          <Card key={group.importId} className="relative col-span-2 overflow-hidden p-4 pt-5 xl:col-span-2">
            <span className="absolute inset-x-0 top-0 h-[3px] bg-brand-500" />
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="icon-chip bg-brand-500/15 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                  <Landmark className="h-4 w-4" />
                </div>
                <p className="mt-3 truncate text-xs font-medium text-slate-500 dark:text-slate-400">{group.accountName}</p>
                <p className="mt-1 text-lg font-bold tracking-tight text-slate-900 dark:text-white">
                  {group.count} para confirmar
                </p>
              </div>
              <Button size="sm" variant="outline" disabled={commit.isPending} onClick={() => commit.mutate(group.importId, { onSuccess: onChange })}>
                Confirmar
              </Button>
            </div>
            <ul className="mt-3 space-y-1">
              {group.lines.map((line) => (
                <li key={line.id} className="flex justify-between gap-3 text-xs text-slate-500">
                  <span className="truncate">{dayLabel(line.date)} · {line.name}</span>
                  <span className="shrink-0 tabular-nums">{formatCurrency(line.amount)}</span>
                </li>
              ))}
            </ul>
          </Card>
        ))}
        {donePoints.map((point) => (
          <PointCard key={point.key} point={point} onOpen={() => setOpenDetail(point.detail)} />
        ))}
      </div>

      {adding && (
        <form
          className="grid gap-2 sm:grid-cols-[1fr_9rem_auto]"
          onSubmit={(event) => {
            event.preventDefault();
            void saveMissing();
          }}
        >
          <Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Nome do gasto" aria-label="Nome do gasto" />
          <CurrencyInput value={amount} onChange={setAmount} aria-label="Valor" />
          <Button type="submit" className="h-10" disabled={saving || !name.trim() || amount <= 0}>
            {saving ? 'Lançando...' : 'Lançar'}
          </Button>
        </form>
      )}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <TextAction onClick={() => setAdding((open) => !open)}>{adding ? 'Fechar' : 'Gasto fora do banco'}</TextAction>
        <TextAction disabled={lock.isPending || split.locked} onClick={() => lock.mutate()}>
          {split.locked || lock.isSuccess ? 'Travado no mês seguinte' : lock.isPending ? 'Travando...' : 'Travar no mês seguinte'}
        </TextAction>
        <Link href="/dashboard/importar" className="flex items-center gap-0.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200">
          Importar extrato
          <ChevronRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <SettlementDetailDialog detailKey={openDetail} split={split} detail={session.detail ?? null} onClose={() => setOpenDetail(null)} />
    </section>
  );
}

type Point = {
  key: string;
  label: string;
  done: boolean;
  gap: number;
  note: string;
  icon: LucideIcon;
  detail: DetailKey;
};

function covered(paid: number, due: number) {
  return due <= 0.009 || paid + 0.009 >= due;
}

function attentionPoints(split: Split): Point[] {
  const points: Point[] = [];

  if (split.titheDue > 0.009) {
    const done = covered(split.tithePaid, split.titheDue);
    points.push({
      key: 'tithe',
      label: split.tithePercent != null ? `Dízimo ${split.tithePercent}%` : 'Dízimo',
      done,
      gap: Math.max(0, split.titheDue - split.tithePaid),
      note: 'falta lançar doações',
      icon: Heart,
      detail: { kind: 'tithe' },
    });
  }

  // As dívidas entram juntas no card “Dívidas este mês”; só a fatura do cartão mantém card próprio.
  for (const debt of split.minimums) {
    if (debt.id !== 'credit-card-bill') continue;
    if (debt.due <= 0.009 && debt.paid <= 0.009) continue;
    const done = covered(debt.paid, debt.due);
    points.push({
      key: debt.id,
      label: debt.name,
      done,
      gap: Math.max(0, debt.due - debt.paid),
      note: debt.target ? 'falta pagar o mínimo (recebe o extra)' : 'falta pagar o mínimo',
      icon: debt.id === 'credit-card-bill' ? CreditCard : Landmark,
      detail: { kind: 'debt', id: debt.id },
    });
  }

  if (split.fixedDue > 0.009) {
    const done = covered(split.fixedSpent, split.fixedDue);
    points.push({
      key: 'fixed',
      label: 'Contas fixas',
      done,
      gap: Math.max(0, split.fixedDue - split.fixedSpent),
      note: 'falta lançar',
      icon: Receipt,
      detail: { kind: 'fixed' },
    });
  }

  return points;
}

function DebtsCard({ split, onOpen }: { split: Split; onOpen: () => void }) {
  const overview = debtsOverview(split);
  if (overview.rows.length === 0) return null;
  const tone = debtsTone(overview.rows);
  const colors = DEBTS_TONE[tone];
  const percent = overview.planned > 0.009 ? Math.min(100, (overview.paid / overview.planned) * 100) : 100;
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        'col-span-2 cursor-pointer rounded-[1.25rem] border bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_rgba(15,23,42,0.05)] transition-colors hover:bg-slate-50 sm:p-5 xl:col-span-4 dark:bg-white/[0.04] dark:shadow-none dark:hover:bg-white/[0.07]',
        colors.border,
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Dívidas este mês</p>
          <div className="mt-2 flex items-end gap-6">
            <Stat label="Pago no mês" value={formatCurrency(overview.paid)} size="lg" className={colors.text} />
            <Stat label="Previsto" value={formatCurrency(overview.planned)} size="sm" className="text-slate-500 dark:text-slate-400" />
          </div>
        </div>
        <div className={cn('icon-chip', colors.chip)}>
          {tone === 'done' ? <Check className="h-4 w-4" /> : tone === 'open' ? <AlertTriangle className="h-4 w-4" /> : <Landmark className="h-4 w-4" />}
        </div>
      </div>
      <div className="mt-3 h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
        <div className={cn('h-full rounded-full', colors.bar)} style={{ width: `${percent}%` }} />
      </div>
    </div>
  );
}

function PointCard({ point, onOpen }: { point: Point; onOpen: () => void }) {
  const Icon = point.done ? Check : point.icon;
  return (
    <Card
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onOpen();
        }
      }}
      className="relative cursor-pointer overflow-hidden p-4 pt-5 transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.06]"
    >
      <span className={cn('absolute inset-x-0 top-0 h-[3px]', point.done ? 'bg-brand-green-500' : 'bg-orange-700')} />
      <div
        className={cn(
          'icon-chip',
          point.done
            ? 'bg-brand-green-500/15 text-brand-green-700 dark:bg-brand-green-500/15 dark:text-brand-green-400'
            : 'bg-orange-700/10 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300',
        )}
      >
        <Icon className="h-4 w-4" />
      </div>
      <p className="mt-3 truncate text-xs font-medium text-slate-500 dark:text-slate-400">{point.label}</p>
      {point.done ? (
        <p className="mt-1 flex items-center gap-1 text-sm font-semibold text-brand-green-700 dark:text-brand-green-400">
          Pago
          <ChevronRight className="h-3 w-3" />
        </p>
      ) : (
        <>
          <p className="mt-1 truncate text-lg font-bold tracking-tight text-orange-800 sm:text-xl dark:text-orange-300">
            {formatCurrency(point.gap)}
          </p>
          <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-400">
            <span className="truncate">{point.note}</span>
            <ChevronRight className="h-3 w-3 shrink-0" />
          </p>
        </>
      )}
    </Card>
  );
}

function TextAction({ children, ...props }: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      className="flex items-center gap-0.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-800 disabled:opacity-50 dark:text-slate-400 dark:hover:text-slate-200"
      {...props}
    >
      {children}
      <ChevronRight className="h-3.5 w-3.5" />
    </button>
  );
}
