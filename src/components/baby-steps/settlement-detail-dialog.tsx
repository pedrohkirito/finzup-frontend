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
  minimums: Array<{ id: string; name: string; due: number; paid: number; target: boolean }>;
  minimumsDue: number;
  minimumsPaid: number;
  fixedDue: number;
  fixedSpent: number;
  attackPlanned: number;
  attackPaid: number;
  attackRemaining: number;
  eatenAmount: number;
  variableSpent: number;
  targetDebtName: string | null;
  eatenBy: Array<{ categoryName: string; amount: number }>;
  locked: boolean;
};
export type DetailKey = { kind: 'tithe' | 'fixed' | 'attack' | 'eaten' } | { kind: 'debt'; id: string };

const CARD_DEBT_ID = 'credit-card-bill';
const brl = formatCurrency;
const gap = (due: number, paid: number) => Math.max(0, due - paid);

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
            ? `Esta é a dívida que recebe o extra do mês: além do mínimo, ela recebe o que sobrar (veja “Extra para quitar ${debt.name}”).`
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

function AttackBody({ split, detail }: { split: DetailSplit; detail: SettlementDetail }) {
  const target = split.targetDebtName ?? 'a menor dívida';
  const toPay = gap(split.attackRemaining, split.attackPaid);
  return (
    <>
      <Section title={split.locked ? 'Valores travados no mês anterior' : 'A conta do mês'}>
        {!split.locked && <Line label="Receitas" value={brl(split.income)} />}
        <Line label={`− Dízimo${split.tithePercent != null ? ` (${split.tithePercent}%)` : ''}`} value={brl(split.titheDue)} />
        <Line label="− Mínimos das dívidas e fatura" value={brl(split.minimumsDue)} />
        <Line label="− Contas fixas" value={brl(split.fixedDue)} />
        <Line label={`= Extra para ${target}`} value={brl(split.attackPlanned)} strong />
      </Section>
      <Section title="O que já mexeu nesse extra">
        <Line label="− Gastos do dia a dia" value={brl(split.eatenAmount)} />
        <Line label="= Extra ainda reservado" value={brl(split.attackRemaining)} strong />
        <Line label={`− Já pago a ${target} além do mínimo`} value={brl(split.attackPaid)} />
        <Line label="= Falta pagar" value={brl(toPay)} strong tone={toPay > 0.009 ? 'bad' : 'good'} />
      </Section>
      {detail.variableItems.length > 0 && (
        <Section title="Gastos do dia a dia no mês" total={split.variableSpent}>
          <Items items={detail.variableItems} empty="" />
        </Section>
      )}
      <Note>
        No Passo 2, toda a sobra do mês é reservada para quitar a menor dívida. Por isso o extra costuma ser um valor
        grande: ele é “receita menos tudo que já tem destino”. Gastos do dia a dia saem dele, e o que sobra precisa
        ser pago à dívida.
      </Note>
      <ActionLink href="/dashboard/despesas">Registrar pagamento da dívida</ActionLink>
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
  if (key.kind === 'attack') return `Extra para quitar ${split.targetDebtName ?? 'a menor dívida'}`;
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
          <DialogDescription>Como esse valor foi calculado neste mês.</DialogDescription>
        </DialogHeader>
        <ScrollArea className="-mr-5 max-h-[60vh] sm:-mr-6">
          <div className="space-y-4 pr-5 sm:pr-6">
            {detailKey?.kind === 'tithe' && <TitheBody split={split} detail={data} />}
            {detailKey?.kind === 'debt' && <DebtBody split={split} detail={data} id={detailKey.id} />}
            {detailKey?.kind === 'fixed' && <FixedBody split={split} detail={data} />}
            {detailKey?.kind === 'attack' && <AttackBody split={split} detail={data} />}
            {detailKey?.kind === 'eaten' && <EatenBody split={split} />}
          </div>
        </ScrollArea>
      </DialogContent>
    </Dialog>
  );
}
