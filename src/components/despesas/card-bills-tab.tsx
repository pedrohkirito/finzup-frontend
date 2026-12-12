'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { ChevronDown, CreditCard } from 'lucide-react';
import { api } from '@/lib/api';
import { cn, formatCurrency } from '@/lib/utils';
import { dayMonthLabel } from '@/lib/card-bills';
import type { CardBill, CashFlowMovement } from '@/types';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { EmptyEntries } from '@/components/finance/dated-entry-list';
import { EntryList, ExpenseCardLayout } from '@/components/despesas/expense-card-layout';
import { ListRowsSkeleton } from '@/components/layout/page-skeletons';
import { PayBillDialog } from '@/components/fluxo/pay-bill-dialog';
import { CASH_FLOW_SOURCE_LABELS } from '@/components/fluxo/cash-flow-labels';

const STATUS: Record<CardBill['status'], { label: string; variant: 'default' | 'secondary' | 'outline' }> = {
  open: { label: 'Aberta', variant: 'outline' },
  closed: { label: 'Fechada', variant: 'secondary' },
  paid: { label: 'Paga', variant: 'default' },
};

/** A fatura em aberto no formato que o diálogo "Marcar fatura como paga" do fluxo usa. */
function openBillMovement(bill: CardBill): CashFlowMovement {
  const open = bill.items.filter((i) => !i.paid);
  return {
    id: `bill:${bill.card.id}:${bill.cycle}`,
    source: 'credit_card_bill',
    name: `Fatura ${bill.card.name}`,
    amount: bill.openTotal,
    direction: 'out',
    day: null,
    scope: 'mixed',
    bankAccountId: null,
    creditCardId: bill.card.id,
    items: open.map((i) => ({ id: i.id, source: i.source, name: i.name, amount: i.amount, direction: 'out', day: null, scope: 'mixed', bankAccountId: null })),
  };
}

function BillDates({ bill }: { bill: CardBill }) {
  const closing = dayMonthLabel(bill.closingDate);
  const due = dayMonthLabel(bill.dueDate);
  if (!closing) return <span>Sem fechamento cadastrado{due ? ` · vence ${due}` : ''}</span>;
  return (
    <span>
      Fecha {closing}
      {due ? ` · vence ${due}` : ' · sem vencimento cadastrado'}
    </span>
  );
}

function BillCard({ bill, onPay, canPay }: { bill: CardBill; onPay: () => void; canPay: boolean }) {
  const status = STATUS[bill.status];
  // Começa fechado: a linha mostra só o resumo; abrir mostra as compras e o pagamento.
  const [expanded, setExpanded] = useState(false);
  const count = bill.items.length;
  const detailsId = `card-bill-${bill.card.id}`;
  return (
    <section className="space-y-2">
      <div className="flex items-start gap-2 px-1">
        <button
          type="button"
          onClick={() => setExpanded((v) => !v)}
          aria-expanded={expanded}
          aria-controls={detailsId}
          className="flex min-h-11 min-w-0 flex-1 items-start gap-2 rounded-lg text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
        >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 shrink-0 text-brand-700 dark:text-brand-300" aria-hidden />
            <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-white">{bill.card.name}</h3>
            <Badge variant={status.variant}>{status.label}</Badge>
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            <BillDates bill={bill} />
            {` · ${count} ${count === 1 ? 'compra' : 'compras'}`}
          </p>
        </div>
        <div className="ml-auto text-right">
          <p className="text-base font-semibold tabular-nums text-brand-700 dark:text-brand-300">{formatCurrency(bill.total)}</p>
          {bill.paidTotal > 0 && bill.openTotal > 0 && (
            <p className="text-xs tabular-nums text-slate-500 dark:text-slate-400">
              {formatCurrency(bill.openTotal)} em aberto · {formatCurrency(bill.paidTotal)} pago
            </p>
          )}
        </div>
          <ChevronDown
            aria-hidden
            className={cn('mt-1 h-4 w-4 shrink-0 text-slate-400 transition-transform', expanded && 'rotate-180')}
          />
        </button>
      </div>

      {expanded && (
      <div id={detailsId} className="space-y-2">
      {!bill.closingDate && (
        <p className="px-1 text-xs text-slate-500 dark:text-slate-400">
          Sem fechamento, a fatura junta o que foi lançado no mês.{' '}
          <Link href="/dashboard/configuracoes" className="underline underline-offset-2">
            Cadastrar fechamento
          </Link>
        </p>
      )}
      {bill.items.length === 0 ? (
        <EmptyEntries message="Nenhuma compra nesta fatura." />
      ) : (
        <EntryList>
          {bill.items.map((item) => (
            <ExpenseCardLayout
              key={item.id}
              title={item.name}
              meta={
                <span>
                  {CASH_FLOW_SOURCE_LABELS[item.source]}
                  {' · '}
                  {item.purchaseDate ? `compra ${dayMonthLabel(item.purchaseDate)}` : `sem data (${item.entryMonth.split('-').reverse().join('/')})`}
                </span>
              }
              amount={<span className={cn('tabular-nums', item.paid ? 'text-slate-400 line-through decoration-1' : 'text-slate-900 dark:text-white')}>{formatCurrency(item.amount)}</span>}
              status={item.paid ? <span className="text-xs text-emerald-700 dark:text-emerald-400">Pago</span> : null}
            />
          ))}
        </EntryList>
      )}

      {canPay && bill.openTotal > 0 && (
        <div className="flex justify-end">
          <Button variant="outline" size="sm" className="min-h-10" onClick={onPay}>
            Marcar fatura como paga
          </Button>
        </div>
      )}
      </div>
      )}
    </section>
  );
}

/**
 * Aba "Cartões" de Despesas: a fatura de cada cartão que entra no mês da tela (a mesma do fluxo de caixa,
 * pelo modo do cartão), com fechamento, vencimento e as compras do ciclo.
 */
export function CardBillsTab({ monthId }: { monthId: string | null | undefined }) {
  const queryClient = useQueryClient();
  const [paying, setPaying] = useState<CashFlowMovement | null>(null);
  const { data, isLoading } = useQuery({
    queryKey: ['months', monthId, 'card-bills'],
    queryFn: () => api.get<{ monthId: string; bills: CardBill[] }>(`/months/${monthId}/card-bills`),
    enabled: !!monthId,
  });

  if (!monthId || isLoading) return <ListRowsSkeleton rows={4} />;
  const bills = data?.bills ?? [];
  if (bills.length === 0) {
    return (
      <EmptyEntries
        message="Nenhum cartão de crédito cadastrado."
        action={
          <Button asChild variant="outline" className="h-11">
            <Link href="/dashboard/configuracoes">Cadastrar cartão</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="space-y-6">
      <p className="px-1 text-xs text-slate-500 dark:text-slate-400">
        A fatura de cada cartão que entra neste mês, pela regra do cartão (mês da compra ou da fatura), igual ao fluxo de caixa.
      </p>
      {bills.map((bill) => (
        <BillCard key={bill.card.id} bill={bill} canPay onPay={() => setPaying(openBillMovement(bill))} />
      ))}
      <PayBillDialog
        open={paying != null}
        onOpenChange={(open) => {
          if (open) return;
          setPaying(null);
          void queryClient.invalidateQueries({ queryKey: ['expenses'] });
          void queryClient.invalidateQueries({ queryKey: ['installments'] });
          void queryClient.invalidateQueries({ queryKey: ['summary'] });
        }}
        monthId={monthId}
        bill={paying}
      />
    </div>
  );
}
