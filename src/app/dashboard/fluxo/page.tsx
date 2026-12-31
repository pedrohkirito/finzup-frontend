'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CalendarClock, Info } from 'lucide-react';
import { useMonthStore } from '@/hooks/use-month';
import { useBankAccounts } from '@/hooks/use-bank-accounts';
import { useCashFlow } from '@/hooks/use-cash-flow';
import { useBusinessEnabled, useScopeFilter, useScopeLabel, SCOPE_LONG_LABELS } from '@/hooks/use-finance-scope';
import { cn, formatCurrency, formatMonth } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CashFlowChart } from '@/components/fluxo/cash-flow-chart';
import { CashFlowMovementRow } from '@/components/fluxo/cash-flow-movement';
import { PayBillDialog } from '@/components/fluxo/pay-bill-dialog';
import { TransfersCard } from '@/components/transfers/transfers-card';
import { PageHeader } from '@/components/layout/page-header';
import { formatFlowDate, todayInMonth } from '@/components/fluxo/cash-flow-labels';
import type { CashFlow, CashFlowMovement } from '@/types';
import { CashFlowPageSkeleton } from '@/components/layout/page-skeletons';

function balanceColor(value: number) {
  return value < 0 ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white';
}

function Breakdown({ flow, showScope }: { flow: CashFlow; showScope: boolean }) {
  const accounts = flow.byAccount.filter((a) => a.inflow !== 0 || a.outflow !== 0);
  const showAccounts = accounts.length > 1 || (accounts.length === 1 && accounts[0].bankAccountId !== null);
  if (!showAccounts && !showScope) return null;
  return (
    <div className={cn('grid gap-4', showAccounts && showScope && 'md:grid-cols-2')}>
      {showAccounts && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Por conta</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {accounts.map((a) => (
                <li key={a.bankAccountId ?? 'none'} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 truncate text-slate-700 dark:text-slate-200">{a.name}</span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className={cn('font-semibold', balanceColor(a.net))}>{formatCurrency(a.net)}</span>
                    <span className="block text-xs text-slate-400">
                      +{formatCurrency(a.inflow)} / −{formatCurrency(a.outflow)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
      {showScope && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-base">Por espaço</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {(flow.bySpace?.length
                ? flow.bySpace.map((s) => ({ key: s.spaceId, label: s.name, ...s }))
                : flow.byScope.map((s) => ({ key: s.scope, label: SCOPE_LONG_LABELS[s.scope], ...s }))
              ).map((s) => (
                <li key={s.key} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="min-w-0 truncate text-slate-700 dark:text-slate-200">{s.label}</span>
                  <span className="shrink-0 text-right tabular-nums">
                    <span className={cn('font-semibold', balanceColor(s.net))}>{formatCurrency(s.net)}</span>
                    <span className="block text-xs text-slate-400">
                      +{formatCurrency(s.inflow)} / −{formatCurrency(s.outflow)}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function FluxoDeCaixaPage() {
  const { selectedMonthId, unlockedClosedMonthId } = useMonthStore();
  const [scope] = useScopeFilter();
  const scopeLabel = useScopeLabel();
  const businessEnabled = useBusinessEnabled();
  const [account, setAccount] = useState('all');
  const [showAllDays, setShowAllDays] = useState(false);
  const [payBill, setPayBill] = useState<CashFlowMovement | null>(null);
  const { data: accounts } = useBankAccounts();
  const { data: flow, isLoading, isError } = useCashFlow(selectedMonthId, scope, account);
  const accountNames = new Map((accounts ?? []).map((a) => [a.id, a.name]));

  if (!selectedMonthId || isLoading) {
    return <CashFlowPageSkeleton />;
  }

  if (isError || !flow) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-200 px-6 py-10 text-center text-sm text-slate-500 dark:border-white/[0.08] dark:text-slate-400">
        Não foi possível carregar o fluxo de caixa.
        {account !== 'all' && (
          <Button variant="outline" size="sm" className="ml-2" onClick={() => setAccount('all')}>
            Ver todas as contas
          </Button>
        )}
      </div>
    );
  }

  const today = todayInMonth(flow.year, flow.month);
  const { totals } = flow;
  const hasMovements = totals.datedCount + totals.undatedCount > 0;
  const visibleDays = showAllDays ? flow.days : flow.days.filter((d) => d.movements.length > 0 || d.day === today);
  const startBalance = flow.openingBalance + flow.undated.net;
  const scopeVisible = businessEnabled && scope === 'all';
  const filterLabel = [
    scopeLabel,
    account === 'all' ? null : account === 'none' ? 'Sem conta' : accountNames.get(account),
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <div className="space-y-6">
      <PageHeader
        title="Fluxo de caixa"
        description={
          <>
            Saldo previsto dia a dia em {formatMonth(flow.year, flow.month)}
            {filterLabel ? ` · ${filterLabel}` : ''}
          </>
        }
        actions={
          accounts && accounts.length > 0 ? (
            <Select value={account} onValueChange={setAccount}>
              <SelectTrigger className="w-full sm:w-52" aria-label="Filtrar por conta">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">Todas as contas</SelectItem>
                {accounts.map((a) => (
                  <SelectItem key={a.id} value={a.id}>
                    {a.name}
                  </SelectItem>
                ))}
                <SelectItem value="none">Sem conta</SelectItem>
              </SelectContent>
            </Select>
          ) : null
        }
      />

      <div className="rounded-[1.25rem] border border-brand-100 bg-gradient-to-br from-brand-50 to-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_rgba(15,23,42,0.05)] sm:p-6 dark:border-white/10 dark:from-brand-500/15 dark:to-white/[0.04] dark:shadow-none">
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Saldo previsto</p>
        <p
          className={cn(
            'mt-2 text-3xl font-bold tracking-tight sm:text-4xl',
            totals.closingBalance < 0 ? 'text-red-500 dark:text-red-400' : 'brand-gradient-text',
          )}
        >
          {formatCurrency(totals.closingBalance)}
        </p>
        <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
          entrou {formatCurrency(totals.inflow)}
          {' · '}
          saiu {formatCurrency(totals.outflow)}
          {' · '}
          menor saldo {formatCurrency(totals.lowestBalance)}
          {totals.lowestBalanceDay > 0 ? ` no dia ${totals.lowestBalanceDay}` : ' no início do mês'}
        </p>
      </div>

      {!hasMovements ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-200 px-6 py-14 text-center dark:border-white/[0.08]">
          <div className="icon-chip mb-4 h-14 w-14 rounded-2xl bg-brand-500/10 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">
            <CalendarClock className="h-7 w-7" />
          </div>
          <p className="font-medium text-slate-700 dark:text-slate-200">Nada previsto para este filtro</p>
          <p className="mt-1 max-w-md text-sm text-slate-500 dark:text-slate-400">
            Cadastre receitas e despesas e, em “Mais detalhes”, informe o dia do mês para ver o saldo dia a dia.
          </p>
        </div>
      ) : (
        <>
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Saldo previsto</CardTitle>
              <p className="text-sm text-slate-500 dark:text-slate-400">Saldo no fim de cada dia, considerando tudo o que está cadastrado no mês.</p>
            </CardHeader>
            <CardContent>
              <CashFlowChart flow={flow} today={today} />
            </CardContent>
          </Card>

          {flow.undated.movements.length > 0 && (
            <Card>
              <CardHeader className="pb-1">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle className="text-base">Sem data · início do mês</CardTitle>
                    <p className="mt-1 flex items-start gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      Lançamentos sem dia contam no início do mês. Informe o dia em “Mais detalhes” para posicioná-los no fluxo.
                    </p>
                  </div>
                  <span className={cn('shrink-0 text-sm font-semibold tabular-nums', balanceColor(startBalance))}>
                    {formatCurrency(startBalance)}
                  </span>
                </div>
              </CardHeader>
              <CardContent>
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {flow.undated.movements.map((m) => (
                    <CashFlowMovementRow
                      key={m.id}
                      movement={m}
                      accountName={m.bankAccountId ? accountNames.get(m.bankAccountId) : undefined}
                      accountNames={accountNames}
                      showScope={scopeVisible}
                      onPayBill={setPayBill}
                    />
                  ))}
                </ul>
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between gap-3 pb-1">
              <CardTitle className="text-base">Dia a dia</CardTitle>
              <Button variant="ghost" size="sm" onClick={() => setShowAllDays((v) => !v)}>
                {showAllDays ? 'Só dias com movimento' : 'Mostrar todos os dias'}
              </Button>
            </CardHeader>
            <CardContent className="px-3 sm:px-6">
              {visibleDays.length === 0 ? (
                <p className="py-6 text-center text-sm text-slate-500 dark:text-slate-400">
                  Nenhum lançamento com data neste mês.
                </p>
              ) : (
                <ol className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {visibleDays.map((d) => {
                    const isToday = d.day === today;
                    const summary = (
                      <div className="flex items-center justify-between gap-3 py-2">
                        <span className="text-sm text-slate-800 dark:text-slate-100">
                          {formatFlowDate(d.date)}
                          {isToday ? ' · hoje' : ''}
                        </span>
                        <span className={cn('text-sm font-semibold tabular-nums', balanceColor(d.balance))}>
                          {formatCurrency(d.balance)}
                        </span>
                      </div>
                    );
                    if (d.movements.length === 0) {
                      return <li key={d.day}>{summary}</li>;
                    }
                    return (
                      <li key={d.day}>
                        <details open>
                          <summary className="cursor-pointer">{summary}</summary>
                          <ul className="pb-2">
                            {d.movements.map((m) => (
                              <CashFlowMovementRow
                                key={m.id}
                                movement={m}
                                accountName={m.bankAccountId ? accountNames.get(m.bankAccountId) : undefined}
                                accountNames={accountNames}
                                showScope={scopeVisible}
                                onPayBill={setPayBill}
                              />
                            ))}
                          </ul>
                        </details>
                      </li>
                    );
                  })}
                </ol>
              )}
            </CardContent>
          </Card>

          <Breakdown flow={flow} showScope={scopeVisible} />
        </>
      )}

      {businessEnabled && <TransfersCard monthId={flow.monthId} isMonthOpen={flow.status === 'open' || flow.monthId === unlockedClosedMonthId} />}

      <PayBillDialog
        open={payBill != null}
        onOpenChange={(open) => {
          if (!open) setPayBill(null);
        }}
        monthId={flow.monthId}
        bill={payBill}
        queryString={
          (scope !== 'all' || account !== 'all')
            ? `?${new URLSearchParams({
                ...(scope !== 'all' ? { scope } : {}),
                ...(account !== 'all' ? { bankAccountId: account } : {}),
              }).toString()}`
            : ''
        }
      />

      <p className="text-xs text-slate-400">
        <details>
          <summary className="cursor-pointer">Como a fatura do cartão entra no saldo</summary>
          <span className="mt-1 block space-y-1">
            <span className="block">
              As compras no cartão saem do caixa como uma única fatura, no dia do vencimento (cadastre fechamento e vencimento em{' '}
              <Link href="/dashboard/configuracoes" className="underline hover:text-slate-600 dark:hover:text-slate-200">
                Configurações
              </Link>
              ). Cada compra conta uma vez só.
            </span>
            <span className="block">
              Em cada cartão você escolhe o mês: <strong>mês da compra</strong> (a fatura entra no mês em que você comprou; compras depois do
              fechamento vão para o mês seguinte) ou <strong>mês da fatura</strong> (entra no mês em que ela vence de verdade; se vence antes
              do fechamento, cai no mês seguinte).
            </span>
            <span className="block">
              A fatura <strong>em aberto</strong> sai do caixa no vencimento. O que já foi marcado como pago aparece como <strong>Fatura paga</strong> no
              dia do pagamento e sai do saldo da conta escolhida no pagamento. Item pago sem conta fica só como informação (não entra no
              saldo) e aparece com o aviso <strong>falta a conta</strong>. Não lance o pagamento da fatura como despesa, senão ele conta duas
              vezes. Em cada dia, os itens do mesmo cartão ficam juntos numa linha só; toque nela para ver os itens. Use <strong>Marcar
              fatura como paga</strong> na fatura em aberto, com a data em que o pagamento saiu da conta — funciona mesmo se o mês da compra já
              estiver fechado. Cada mês começa do zero, então o saldo aqui pode ser diferente do saldo da sua conta e do Resumo.
            </span>
          </span>
        </details>
      </p>
    </div>
  );
}
