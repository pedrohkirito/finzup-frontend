'use client';

import type { ReactNode } from 'react';
import Link from 'next/link';
import { ExternalLink } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn, formatCurrency } from '@/lib/utils';

export type DetailItem = { name: string; amount: number; note?: string };
export type SettlementDetail = {
  incomeItems: DetailItem[];
  donationItems: DetailItem[];
  fixedItems: DetailItem[];
  variableItems: DetailItem[];
  cardItems: DetailItem[];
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

function DebtsBody({ split }: { split: DetailSplit }) {
  const overview = debtsOverview(split);
  const target = split.targetDebtName ?? 'a menor dívida';
  return (
    <>
      <div className="space-y-1">
        <Line label="Previsto no mês" value={brl(overview.planned)} />
        <Line label="Já pago" value={brl(overview.paid)} />
        <Line label="Falta pagar" value={brl(overview.missing)} strong tone={overview.missing > 0.009 ? 'bad' : 'good'} />
      </div>
      <ul className="space-y-2">
        {overview.rows.map((row) => (
          <li
            key={row.id}
            className={cn(
              'space-y-1 rounded-xl border px-3 py-2.5',
              row.target
                ? 'border-brand-200 bg-brand-50/60 dark:border-brand-500/30 dark:bg-brand-500/10'
                : 'border-slate-100 bg-slate-50 dark:border-white/[0.06] dark:bg-white/[0.04]',
            )}
          >
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-sm font-semibold">{row.name}</span>
              {row.target && (
                <span className="shrink-0 text-[11px] font-semibold uppercase tracking-wide text-brand-600 dark:text-brand-300">
                  recebe o extra
                </span>
              )}
            </div>
            <Line
              label={`Mínimo ${row.minimumPaid ? '· pago' : '· em aberto'}`}
              value={brl(row.due)}
              tone={row.minimumPaid ? 'good' : undefined}
            />
            {row.target && <Line label="Extra do mês" value={brl(row.extra)} />}
            <Line label="Pago no mês" value={brl(row.paid)} />
            <Line label="Falta no mês" value={brl(row.missing)} tone={row.missing > 0.009 ? 'bad' : 'good'} />
            {row.remainingBalance != null && (
              <p className="text-xs text-slate-400">Saldo devedor: {brl(row.remainingBalance)}</p>
            )}
          </li>
        ))}
      </ul>
      <Note>
        O extra é a sobra do mês no método: depois do dízimo, dos mínimos e das contas fixas, o que sobra vai para{' '}
        {target}, a menor dívida, nunca mais do que falta para quitá-la.
        {split.attackCapped ? ' Neste mês o extra foi limitado ao saldo dela; o resto fica livre.' : ''}
      </Note>
      <ActionLink href="/dashboard/despesas">Lançar pagamento das dívidas</ActionLink>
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
      <DialogContent className="!flex max-h-[85vh] !flex-col gap-4 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{detailKey ? settlementDetailTitle(detailKey, split) : ''}</DialogTitle>
          <DialogDescription>
            {detailKey?.kind === 'debts' ? 'O que cada dívida pede neste mês e o que já foi pago.' : 'Como esse valor foi calculado neste mês.'}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="-mr-5 max-h-[60vh] sm:-mr-6">
          <div className="space-y-4 pr-5 sm:pr-6">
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
