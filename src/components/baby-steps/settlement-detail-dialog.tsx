'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, dialogBleedClassName } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn, formatCurrency } from '@/lib/utils';
import { useBabySteps } from '@/hooks/use-baby-steps';

export type DetailItem = { name: string; amount: number; note?: string };
export type SettlementDetail = {
  incomeItems: DetailItem[];
  donationItems: DetailItem[];
  fixedItems: DetailItem[];
  variableItems: DetailItem[];
  cardItems: DetailItem[];
  /** Gastos pagos com caixinha: ficam fora do Método. */
  pocketItems?: DetailItem[];
};
export type DetailSplit = {
  income: number;
  titheDue: number;
  tithePaid: number;
  tithePercent: number | null;
  minimums: Array<{ id: string; name: string; due: number; paid: number; target: boolean; remainingBalance?: number; isCard?: boolean }>;
  minimumsDue: number;
  minimumsPaid: number;
  fixedDue: number;
  fixedSpent: number;
  attackPlanned: number;
  attackPaid: number;
  attackRemaining: number;
  attackCapped?: boolean;
  eatenAmount: number;
  variableSpent: number;
  targetDebtName: string | null;
  eatenBy: Array<{ categoryName: string; amount: number }>;
  locked: boolean;
};
export type DetailKey = { kind: 'tithe' | 'fixed' | 'debts' | 'eaten' } | { kind: 'debt'; id: string };

const CARD_DEBT_ID = 'credit-card-bill';
const brl = formatCurrency;
const gap = (due: number, paid: number) => Math.max(0, due - paid);

export type DebtsOverviewRow = {
  id: string;
  name: string;
  due: number;
  paid: number;
  extra: number;
  missing: number;
  minimumPaid: boolean;
  target: boolean;
  remainingBalance: number | null;
};

/**
 * Resumo das dívidas do mês, sem a fatura do cartão (ela tem card próprio e nunca recebe o extra).
 * Total previsto = mínimos + extra da dívida-alvo. O extra já vem limitado ao saldo dela pelo backend.
 */
export function debtsOverview(split: DetailSplit) {
  const extra = Math.max(split.attackRemaining, split.attackPaid);
  const rows: DebtsOverviewRow[] = split.minimums
    .filter((debt) => debt.id !== CARD_DEBT_ID && !debt.isCard)
    .map((debt) => {
      const share = debt.target ? extra : 0;
      return {
        id: debt.id,
        name: debt.name,
        due: debt.due,
        paid: debt.paid,
        extra: share,
        missing: gap(debt.due + share, debt.paid),
        minimumPaid: debt.due <= 0.009 || debt.paid + 0.009 >= debt.due,
        target: debt.target,
        remainingBalance: debt.remainingBalance ?? null,
      };
    });
  const planned = rows.reduce((sum, row) => sum + row.due + row.extra, 0);
  const paid = rows.reduce((sum, row) => sum + row.paid, 0);
  const missing = rows.reduce((sum, row) => sum + row.missing, 0);
  return { rows, planned, paid, missing, extra };
}

export type DebtsTone = 'open' | 'extra' | 'done';

/** open = algum mínimo em aberto; extra = mínimos pagos, falta o extra; done = mês quitado. */
export function debtsTone(rows: DebtsOverviewRow[]): DebtsTone {
  if (rows.some((row) => !row.minimumPaid)) return 'open';
  if (rows.some((row) => row.missing > 0.009)) return 'extra';
  return 'done';
}

export const DEBTS_TONE = {
  open: {
    bar: 'bg-red-500',
    text: 'text-red-600 dark:text-red-400',
    border: 'border-red-200 dark:border-red-500/30',
    chip: 'bg-red-500/15 text-red-600 dark:text-red-400',
    tint: 'bg-red-50/60 dark:bg-red-500/[0.06]',
  },
  extra: {
    bar: 'bg-amber-500',
    text: 'text-amber-600 dark:text-amber-400',
    border: 'border-amber-200 dark:border-amber-500/30',
    chip: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    tint: 'bg-amber-50/60 dark:bg-amber-500/[0.06]',
  },
  done: {
    bar: 'bg-brand-green-500',
    text: 'text-brand-green-700 dark:text-brand-green-400',
    border: 'border-brand-green-200 dark:border-brand-green-500/30',
    chip: 'bg-brand-green-500/15 text-brand-green-700 dark:text-brand-green-400',
    tint: 'bg-brand-green-50/60 dark:bg-brand-green-500/[0.06]',
  },
} as const;

function Section({ title, total, children }: { title: string; total?: number; children?: ReactNode }) {
  return (
    <div className="space-y-1.5">
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{title}</p>
        {total != null && <span className="text-sm font-semibold tabular-nums">{brl(total)}</span>}
      </div>
      {children}
    </div>
  );
}

function Items({ items, empty }: { items: DetailItem[]; empty: string }) {
  if (items.length === 0) return <p className="text-sm text-slate-400">{empty}</p>;
  return (
    <ul className="space-y-1">
      {items.map((item, index) => (
        <li
          key={`${item.name}-${index}`}
          className="flex items-center justify-between gap-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-1.5 text-sm dark:border-white/[0.06] dark:bg-white/[0.04]"
        >
          <span className="min-w-0 flex-1 truncate">
            {item.name}
            {item.note && <span className="ml-1.5 text-xs text-slate-400">· {item.note}</span>}
          </span>
          <span className="shrink-0 font-medium tabular-nums">{brl(item.amount)}</span>
        </li>
      ))}
    </ul>
  );
}

function Line({ label, value, strong, tone }: { label: string; value: string; strong?: boolean; tone?: 'bad' | 'good' }) {
  return (
    <div className={cn('flex items-baseline justify-between gap-3 text-sm', strong && 'border-t border-slate-200/60 pt-2 font-semibold dark:border-white/10')}>
      <span className={cn(!strong && 'text-slate-600 dark:text-slate-300')}>{label}</span>
      <span
        className={cn(
          'shrink-0 tabular-nums',
          tone === 'bad' && 'text-orange-800 dark:text-orange-300',
          tone === 'good' && 'text-brand-green-700 dark:text-brand-green-400',
        )}
      >
        {value}
      </span>
    </div>
  );
}

function Note({ children }: { children: ReactNode }) {
  return <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs leading-relaxed text-slate-500 dark:bg-white/[0.04] dark:text-slate-400">{children}</p>;
}

function ActionLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex min-h-9 items-center gap-1.5 text-sm font-semibold text-brand-600 hover:underline dark:text-brand-300"
    >
      {children}
      <ExternalLink className="h-3.5 w-3.5" />
    </Link>
  );
}

function TitheBody({ split, detail }: { split: DetailSplit; detail: SettlementDetail }) {
  const missing = gap(split.titheDue, split.tithePaid);
  return (
    <>
      {split.locked ? (
        <Note>Neste mês vale o dízimo travado no mês anterior: {brl(split.titheDue)}.</Note>
      ) : (
        <>
          <Section title="Receitas do mês (base)" total={split.income}>
            <Items items={detail.incomeItems} empty="Nenhuma receita lançada." />
          </Section>
          <Line label={`× ${split.tithePercent ?? 0}% de dízimo`} value={brl(split.titheDue)} strong />
        </>
      )}
      <Section title="Doações já lançadas" total={split.tithePaid}>
        <Items items={detail.donationItems} empty="Nenhuma doação lançada neste mês." />
      </Section>
      <Line label="Falta lançar" value={brl(missing)} strong tone={missing > 0.009 ? 'bad' : 'good'} />
      <Note>
        O dízimo é {split.tithePercent ?? 0}% de tudo que entrou no mês. Toda doação lançada no mês abate esse valor,
        com ou sem a palavra “dízimo” no nome. Se entrar mais uma receita, o valor devido sobe.
      </Note>
      <ActionLink href="/dashboard/doacoes">Lançar doação</ActionLink>
    </>
  );
}

function DebtBody({ split, detail, id }: { split: DetailSplit; detail: SettlementDetail; id: string }) {
  const debt = split.minimums.find((row) => row.id === id);
  if (!debt) return <p className="text-sm text-slate-500">Esta dívida não está mais na separação do mês.</p>;
  const isCard = id === CARD_DEBT_ID;
  const missing = gap(debt.due, debt.paid);
  return (
    <>
      <Line label="Mínimo do mês" value={brl(debt.due)} />
      <Line label="Já pago" value={brl(debt.paid)} />
      <Line label="Falta pagar" value={brl(missing)} strong tone={missing > 0.009 ? 'bad' : 'good'} />
      {isCard && (
        <Section title="Compras no crédito do mês">
          <Items items={detail.cardItems} empty="Nenhuma compra avulsa no crédito." />
        </Section>
      )}
      <Note>
        {isCard
          ? 'A fatura aqui soma só as compras avulsas no cartão. Contas fixas, assinaturas, parcelas e doações no cartão aparecem nos seus próprios cards.'
          : debt.target
            ? 'Esta é a dívida que recebe o extra do mês: além do mínimo, ela recebe o que sobrar (veja o card “Dívidas este mês”).'
            : 'Você paga o mínimo todo mês; o extra vai para a menor dívida.'}
      </Note>
      <ActionLink href="/dashboard/despesas">{isCard ? 'Ver despesas no cartão' : 'Ir para as despesas e parcelas'}</ActionLink>
    </>
  );
}

function FixedBody({ split, detail }: { split: DetailSplit; detail: SettlementDetail }) {
  const missing = gap(split.fixedDue, split.fixedSpent);
  return (
    <>
      <Section title="Contas fixas do mês" total={split.fixedDue}>
        <Items items={detail.fixedItems} empty="Nenhuma conta fixa." />
      </Section>
      <Line label="Já lançado" value={brl(split.fixedSpent)} />
      <Line label="Falta lançar" value={brl(missing)} strong tone={missing > 0.009 ? 'bad' : 'good'} />
      <Note>“Prevista” é uma conta que você cadastrou mas ainda não lançou neste mês.</Note>
      <ActionLink href="/dashboard/despesas">Lançar despesa fixa</ActionLink>
    </>
  );
}

function Chip({ className, children }: { className: string; children: ReactNode }) {
  return <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', className)}>{children}</span>;
}

function Ring({ percent, tone }: { percent: number; tone: DebtsTone }) {
  const r = 30;
  const c = 2 * Math.PI * r;
  return (
    <div className={cn('relative h-20 w-20 shrink-0', DEBTS_TONE[tone].text)}>
      <svg viewBox="0 0 72 72" className="h-full w-full -rotate-90">
        <circle cx="36" cy="36" r={r} fill="none" strokeWidth="8" className="stroke-slate-100 dark:stroke-white/10" />
        <circle
          cx="36"
          cy="36"
          r={r}
          fill="none"
          strokeWidth="8"
          strokeLinecap="round"
          stroke="currentColor"
          strokeDasharray={c}
          strokeDashoffset={c * (1 - percent / 100)}
        />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-sm font-bold">{Math.round(percent)}%</span>
    </div>
  );
}

function DebtBar({ row }: { row: DebtsOverviewRow }) {
  const total = row.due + row.extra;
  if (total <= 0.009) return null;
  const minPct = (row.due / total) * 100;
  const paidMin = Math.min(row.paid, row.due);
  const paidExtra = Math.max(0, Math.min(row.paid - row.due, row.extra));
  return (
    <div className="flex h-2 gap-0.5 overflow-hidden rounded-full">
      <div className="h-full overflow-hidden rounded-l-full bg-slate-100 dark:bg-white/10" style={{ width: `${minPct}%` }}>
        <div
          className={cn('h-full', row.minimumPaid ? 'bg-brand-green-500' : 'bg-red-500')}
          style={{ width: `${row.due > 0 ? (paidMin / row.due) * 100 : 100}%` }}
        />
      </div>
      {row.extra > 0.009 && (
        <div className="h-full flex-1 overflow-hidden rounded-r-full bg-amber-500/20">
          <div className="h-full bg-amber-500" style={{ width: `${(paidExtra / row.extra) * 100}%` }} />
        </div>
      )}
    </div>
  );
}

export function Stat({
  label,
  value,
  className,
  size = 'md',
}: {
  label: string;
  value: ReactNode;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p
        className={cn(
          'truncate font-bold tracking-tight tabular-nums text-slate-900 dark:text-white',
          size === 'lg' ? 'text-2xl' : size === 'md' ? 'text-base' : 'text-sm',
          className,
        )}
      >
        {value}
      </p>
    </div>
  );
}

function Bar({ percent, className }: { percent: number; className: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
      <div className={cn('h-full rounded-full', className)} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
    </div>
  );
}

type PlanDebt = { id: string; balance: number; minimum: number };

/** Bola de neve: paga os mínimos e manda o resto do orçamento para a menor dívida. Devolve meses até quitar cada uma. */
function simulatePayoff(debts: PlanDebt[], extra: number) {
  const live = debts.filter((debt) => debt.balance > 0.009).map((debt) => ({ ...debt }));
  const budget = live.reduce((sum, debt) => sum + debt.minimum, 0) + Math.max(0, extra);
  const months: Record<string, number> = {};
  if (budget <= 0.009) return months;
  for (let month = 1; month <= 600 && live.some((debt) => debt.balance > 0.009); month++) {
    let available = budget;
    const open = live.filter((debt) => debt.balance > 0.009).sort((a, b) => a.balance - b.balance);
    for (const debt of open) {
      const pay = Math.min(debt.minimum, debt.balance, available);
      debt.balance -= pay;
      available -= pay;
    }
    for (const debt of open) {
      if (available <= 0.009) break;
      const pay = Math.min(debt.balance, available);
      debt.balance -= pay;
      available -= pay;
    }
    for (const debt of open) if (debt.balance <= 0.009 && months[debt.id] == null) months[debt.id] = month;
  }
  return months;
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
function monthLabel(offset: number) {
  const date = new Date();
  date.setDate(1);
  date.setMonth(date.getMonth() + offset);
  return `${MONTHS[date.getMonth()]}/${date.getFullYear()}`;
}

function DebtsBody({ split }: { split: DetailSplit }) {
  const { data: steps } = useBabySteps();
  const overview = debtsOverview(split);
  const tone = debtsTone(overview.rows);
  const monthPercent = overview.planned > 0.009 ? Math.min(100, (overview.paid / overview.planned) * 100) : 100;

  const all = (steps?.metrics.snowballDebts ?? []).filter((debt) => debt.kind !== 'credit_card' && debt.id !== CARD_DEBT_ID);
  const byId = new Map(all.map((debt) => [debt.id, debt]));
  const balanceTotal = all.reduce((sum, debt) => sum + debt.remainingBalance, 0);
  const originalTotal = all.reduce((sum, debt) => sum + Math.max(debt.originalAmount ?? debt.remainingBalance, debt.remainingBalance), 0);
  const settledTotal = Math.max(0, originalTotal - balanceTotal);
  const settledPercent = originalTotal > 0.009 ? (settledTotal / originalTotal) * 100 : 0;
  const payoff = simulatePayoff(
    all.map((debt) => ({ id: debt.id, balance: debt.remainingBalance, minimum: debt.installmentAmount })),
    overview.extra,
  );
  // O mês atual ainda conta se falta pagar algo nele.
  const startOffset = overview.missing > 0.009 ? -1 : 0;
  const lastMonth = Object.values(payoff).reduce((max, month) => Math.max(max, month), 0);
  const minimumsPaid = overview.rows.filter((row) => row.minimumPaid).length;

  return (
    <>
      <div className="grid gap-3 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 p-4 dark:border-white/10">
          <div className="flex items-center gap-4">
            <Ring percent={settledPercent} tone="done" />
            <div className="grid flex-1 grid-cols-2 gap-x-4 gap-y-2.5">
              <Stat label="Saldo devedor" value={brl(balanceTotal)} size="lg" className="text-red-600 dark:text-red-400" />
              <Stat label="Já quitado" value={brl(settledTotal)} size="lg" className="text-brand-green-700 dark:text-brand-green-400" />
              <Stat label="Dívidas abertas" value={all.length} />
              <Stat label="Quitação prevista" value={lastMonth > 0 ? monthLabel(lastMonth + startOffset) : '—'} />
            </div>
          </div>
        </section>
        <section className={cn('space-y-3 rounded-2xl border p-4', DEBTS_TONE[tone].border, DEBTS_TONE[tone].tint)}>
          <div className="grid grid-cols-3 gap-3">
            <Stat label="Pago no mês" value={brl(overview.paid)} size="lg" className={DEBTS_TONE[tone].text} />
            <Stat label="Previsto" value={brl(overview.planned)} />
            <Stat label="Mínimos pagos" value={`${minimumsPaid} de ${overview.rows.length}`} />
          </div>
          <Bar percent={monthPercent} className={DEBTS_TONE[tone].bar} />
          <div className="flex items-center justify-between gap-3">
            <Stat label="Extra do mês" value={brl(overview.extra)} size="sm" />
            <Link
              href="/dashboard/despesas"
              className="inline-flex h-9 shrink-0 items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white transition-colors hover:bg-brand-700"
            >
              Lançar pagamento
            </Link>
          </div>
        </section>
      </div>
      <ul className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
        {overview.rows.map((row) => {
          const rowTone: DebtsTone = !row.minimumPaid ? 'open' : row.missing > 0.009 ? 'extra' : 'done';
          const info = byId.get(row.id);
          const balance = info?.remainingBalance ?? row.remainingBalance ?? 0;
          const original = Math.max(info?.originalAmount ?? balance, balance);
          const debtPercent = original > 0.009 ? ((original - balance) / original) * 100 : 0;
          const months = payoff[row.id];
          return (
            <li key={row.id} className={cn('space-y-2.5 rounded-2xl border p-3.5', DEBTS_TONE[rowTone].border)}>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{row.name}</p>
                <div className="mt-1 flex flex-wrap gap-1">
                  {row.missing <= 0.009 ? (
                    <Chip className={DEBTS_TONE.done.chip}>Mês quitado</Chip>
                  ) : (
                    <Chip className={row.minimumPaid ? DEBTS_TONE.done.chip : DEBTS_TONE.open.chip}>
                      {row.minimumPaid ? 'Mínimo pago' : 'Mínimo em aberto'}
                    </Chip>
                  )}
                  {row.target && <Chip className={DEBTS_TONE.extra.chip}>Foco do extra</Chip>}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <Stat label="Pago no mês" value={brl(row.paid)} className={DEBTS_TONE[rowTone].text} />
                <Stat label="Previsto" value={brl(row.due + row.extra)} />
              </div>
              <DebtBar row={row} />
              <div className="grid grid-cols-3 gap-2 border-t border-slate-100 pt-2.5 dark:border-white/[0.06]">
                <Stat label="Saldo" value={brl(balance)} size="sm" />
                <Stat label="Quitado" value={`${Math.round(debtPercent)}%`} size="sm" />
                <Stat label="Quita em" value={months ? monthLabel(months + startOffset) : '—'} size="sm" />
              </div>
              <Bar percent={debtPercent} className="bg-brand-green-500" />
            </li>
          );
        })}
      </ul>
    </>
  );
}

function EatenBody({ split }: { split: DetailSplit }) {
  return (
    <>
      <Section title="Gastos que tiraram do extra" total={split.eatenAmount}>
        <Items items={split.eatenBy.map((row) => ({ name: row.categoryName, amount: row.amount }))} empty="" />
      </Section>
      <Note>
        Gastos do dia a dia saem primeiro do valor livre. Como a sobra do mês já está reservada para quitar{' '}
        {split.targetDebtName ?? 'a menor dívida'}, esses gastos reduzem o extra: {brl(split.eatenAmount)} do extra de{' '}
        {brl(split.attackPlanned)} já foi usado.
      </Note>
      <ActionLink href="/dashboard/despesas">Ver despesas</ActionLink>
    </>
  );
}

export function settlementDetailTitle(key: DetailKey, split: DetailSplit) {
  if (key.kind === 'debt') return split.minimums.find((row) => row.id === key.id)?.name ?? 'Dívida';
  if (key.kind === 'tithe') return split.tithePercent != null ? `Dízimo ${split.tithePercent}%` : 'Dízimo';
  if (key.kind === 'fixed') return 'Contas fixas';
  if (key.kind === 'debts') return 'Dívidas este mês';
  if (key.kind === 'eaten') return 'Gastos que tiraram do extra';
  return 'Detalhe';
}

export function SettlementDetailDialog({
  detailKey,
  split,
  detail,
  onClose,
}: {
  detailKey: DetailKey | null;
  split: DetailSplit;
  detail: SettlementDetail | null;
  onClose: () => void;
}) {
  const data = detail ?? { incomeItems: [], donationItems: [], fixedItems: [], variableItems: [], cardItems: [] };
  return (
    <Dialog open={detailKey != null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent
        className={cn(
          '!flex max-h-[85vh] !flex-col gap-4 sm:max-w-md',
          detailKey?.kind === 'debts' && 'max-h-[90vh] sm:max-w-2xl lg:max-w-5xl',
        )}
      >
        <DialogHeader>
          <DialogTitle>{detailKey ? settlementDetailTitle(detailKey, split) : ''}</DialogTitle>
          <DialogDescription>
            {detailKey?.kind === 'debts' ? 'Total, mês e cada dívida.' : 'Como esse valor foi calculado neste mês.'}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className={cn(dialogBleedClassName, 'max-h-[60vh]', detailKey?.kind === 'debts' && 'max-h-[72vh]')}>
          <div className="space-y-4">
            {detailKey?.kind === 'tithe' && <TitheBody split={split} detail={data} />}
            {detailKey?.kind === 'debt' && <DebtBody split={split} detail={data} id={detailKey.id} />}
            {detailKey?.kind === 'fixed' && <FixedBody split={split} detail={data} />}
            {detailKey?.kind === 'debts' && <DebtsBody split={split} />}
            {detailKey?.kind === 'eaten' && <EatenBody split={split} />}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
