'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { financeTones } from '@/lib/finance-tones';
import { formatCurrency, formatMonthTitle, cn } from '@/lib/utils';
import type { BudgetSummary, MonthSummary } from '@/types';
import { CategoryDetailDialog } from '@/components/categories/category-detail-dialog';
import { CategoryBudgetCard } from '@/components/categories/category-budget-card';
import { SpendingOverview } from '@/components/categories/spending-overview';
import { categoryColorFromId, sortByRelevance } from '@/lib/category-visuals';
import { budgetTerms, useBusinessView } from '@/hooks/use-finance-scope';
import { TrendingUp, TrendingDown, Wallet, CreditCard, PiggyBank, Heart, ChevronRight, ArrowLeftRight } from 'lucide-react';
import {
  BalanceDetailDialog,
  SummaryDetailDialog,
} from '@/components/dashboard/summary-detail-dialog';

function BudgetSection({
  budgets,
  monthTitle,
}: {
  budgets: BudgetSummary[];
  monthTitle: string;
}) {
  const business = useBusinessView();
  const budgetsTitle = budgetTerms(business).title;
  const [openCategoryId, setOpenCategoryId] = useState<string | null>(null);
  const sorted = sortByRelevance(budgets, (b) => b, (b) => b.name);
  const withLimit = budgets.filter((b) => b.limit > 0);
  const totalLimit = withLimit.reduce((sum, b) => sum + b.limit, 0);
  const totalSpent = withLimit.reduce((sum, b) => sum + b.spent, 0);
  const donutRows = budgets.map((b) => ({
    id: b.id,
    name: b.name,
    value: b.spent,
    color: categoryColorFromId(b.id),
  }));

  return (
    <section className="space-y-3">
      <SpendingOverview
        rows={donutRows}
        totalLimit={totalLimit}
        limitedSpent={totalSpent}
        monthTitle={monthTitle}
        actions={
          <Link
            href="/dashboard/categorias"
            className="-my-3 flex min-h-11 shrink-0 items-center gap-0.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-800 md:my-0 dark:text-slate-400 dark:hover:text-slate-200"
          >
            Ver todos
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        }
      />

      <h2 className="px-0.5 text-sm font-semibold text-slate-800 dark:text-slate-100">{budgetsTitle}</h2>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {sorted.map((budget) => (
          <div key={budget.id} className="h-full cursor-pointer" onClick={() => setOpenCategoryId(budget.id)}>
            <CategoryBudgetCard
              name={budget.name}
              spent={budget.spent}
              limit={budget.limit}
              color={categoryColorFromId(budget.id)}
              onOpen={() => setOpenCategoryId(budget.id)}
            />
          </div>
        ))}
      </div>
      <CategoryDetailDialog
        categoryId={openCategoryId}
        open={openCategoryId != null}
        onOpenChange={(open) => !open && setOpenCategoryId(null)}
      />
    </section>
  );
}

type DialogKey =
  | 'receitas'
  | 'despesas'
  | 'doacoes'
  | 'saldo'
  | 'retirada'
  | 'fatura'
  | 'investimentos'
  | null;

export function SummaryCards({ summary }: { summary: MonthSummary }) {
  const [openDialog, setOpenDialog] = useState<DialogKey>(null);
  const business = useBusinessView();
  const payouts = summary.partnerPayouts;
  const payoutItems = (payouts?.items ?? [])
    .filter((p) => p.side === 'out')
    .map((p) => ({ id: p.id, name: p.name, amount: p.amount, linkedToPf: p.counterpart ?? 'PF' }));

  const items = summary.items ?? { incomes: [], expenses: [], donations: [], investments: [] };
  const creditCardItems = summary.creditCardBill.items ?? [];
  const hasBudgets = (summary.budgets?.length ?? 0) > 0;
  const investmentProgress = Math.min(summary.investment.progress, 100);

  const balancePositive = summary.balance >= 0;

  const cards = [
    {
      key: 'receitas' as const,
      title: 'Receitas',
      value: summary.totalIncome,
      icon: TrendingUp,
      bar: 'bg-brand-green-500',
      chip: 'bg-brand-green-500/15 text-brand-green-700 dark:bg-brand-green-500/15 dark:text-brand-green-400',
      amount: financeTones.income.amount,
      itemCount: items.incomes.length,
    },
    {
      key: 'despesas' as const,
      title: 'Despesas',
      value: summary.totalExpenses,
      icon: TrendingDown,
      bar: 'bg-orange-700',
      chip: 'bg-orange-700/10 text-orange-800 dark:bg-orange-500/15 dark:text-orange-300',
      amount: financeTones.expense.amount,
      itemCount: items.expenses.length,
    },
    {
      key: 'fatura' as const,
      title: 'Fatura Cartão',
      value: summary.creditCardBill.total,
      icon: CreditCard,
      bar: 'bg-brand-500',
      chip: 'bg-brand-500/15 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
      amount: 'text-brand-700 dark:text-brand-300',
      itemCount: creditCardItems.length,
    },
    {
      key: 'doacoes' as const,
      title: 'Doações',
      value: summary.totalDonations,
      icon: Heart,
      bar: 'bg-rose-500',
      chip: 'bg-rose-500/15 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
      amount: financeTones.donation.amount,
      itemCount: items.donations.length,
    },
  ];

  return (
    <>
      <div className="space-y-4 sm:space-y-5">
        <div
          className="cursor-pointer rounded-[1.25rem] border border-brand-100 bg-gradient-to-br from-brand-50 to-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_rgba(15,23,42,0.05)] sm:p-6 dark:border-white/10 dark:from-brand-500/15 dark:to-white/[0.04] dark:shadow-none"
          onClick={() => setOpenDialog('saldo')}
        >
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Saldo</p>
              <p
                className={cn(
                  'mt-2 truncate text-3xl font-bold tracking-tight sm:text-4xl',
                  balancePositive ? 'brand-gradient-text' : 'text-red-500 dark:text-red-400',
                )}
              >
                {formatCurrency(summary.balance)}
              </p>
            </div>
            <div
              className={cn(
                'icon-chip',
                balancePositive
                  ? 'bg-brand-500/15 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300'
                  : 'bg-red-500/15 text-red-500 dark:bg-red-500/15 dark:text-red-400',
              )}
            >
              <Wallet className="h-4 w-4" />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <Link
            href="/dashboard/relatorios"
            className="flex min-h-11 items-center gap-0.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-800 md:min-h-0 dark:text-slate-400 dark:hover:text-slate-200"
          >
            Ver relatórios
            <ChevronRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          {cards.map(({ key, title, value, icon: Icon, bar, chip, amount, itemCount }) => (
            <Card
              key={key}
              className="relative cursor-pointer overflow-hidden p-4 pt-5 transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.06]"
              onClick={() => setOpenDialog(key)}
            >
              <span className={cn('absolute inset-x-0 top-0 h-[3px]', bar)} />
              <div className={cn('icon-chip', chip)}>
                <Icon className="h-4 w-4" />
              </div>
              <p className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">{title}</p>
              <p className={cn('mt-1 truncate text-lg font-bold tracking-tight sm:text-xl', amount)}>
                {formatCurrency(value)}
              </p>
              {itemCount !== null && (
                <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-400">
                  {itemCount === 0 ? 'Nenhum item' : `${itemCount} ${itemCount === 1 ? 'item' : 'itens'}`}
                  <ChevronRight className="h-3 w-3" />
                </p>
              )}
            </Card>
          ))}
        </div>

        {business && payouts && (
          <Card
            className="cursor-pointer p-4 transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.06]"
            onClick={() => setOpenDialog('retirada')}
          >
            <div className="flex items-center gap-3">
              <div className="icon-chip bg-sky-500/15 text-sky-600 dark:text-sky-400">
                <ArrowLeftRight className="h-4 w-4" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Retirado para a PF</p>
                <p className="truncate text-lg font-bold tracking-tight text-sky-700 dark:text-sky-300">
                  {formatCurrency(payouts.out)}
                </p>
                <p className="text-xs text-slate-400">
                  {payoutItems.length === 0
                    ? 'Pró-labore, retiradas e lucros do mês'
                    : `${payoutItems.length} ${payoutItems.length === 1 ? 'lançamento' : 'lançamentos'} · pró-labore, retiradas e lucros`}
                </p>
              </div>
              <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
            </div>
          </Card>
        )}

        <Card
          className="cursor-pointer transition-colors hover:bg-slate-50 dark:hover:bg-white/[0.06]"
          onClick={() => setOpenDialog('investimentos')}
        >
          <CardHeader className="flex flex-row items-center gap-3 p-4 pb-2">
            <div className="icon-chip bg-brand-green-500/15 text-brand-green-700 dark:bg-brand-green-500/15 dark:text-brand-green-400">
              <PiggyBank className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <CardTitle className="text-sm font-medium">Meta de Investimento</CardTitle>
              <p className="text-xs text-slate-400">
                {items.investments.length > 0
                  ? `${items.investments.length} ${items.investments.length === 1 ? 'aporte' : 'aportes'} este mês`
                  : 'Nenhum aporte registrado'}
              </p>
            </div>
            <span className="shrink-0 rounded-full bg-brand-green-500/10 px-2.5 py-1 text-xs font-semibold text-brand-green-700 dark:bg-brand-green-500/15 dark:text-brand-green-400">
              {investmentProgress.toFixed(0)}%
            </span>
            <ChevronRight className="h-4 w-4 shrink-0 text-slate-400" />
          </CardHeader>
          <CardContent className="space-y-3 p-4 pt-0">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
                  {formatCurrency(summary.investment.totalInvested)}
                </p>
                <p className="text-xs text-slate-400">investidos</p>
              </div>
              <p className="text-sm text-slate-500">
                Meta:{' '}
                <span className="font-medium text-slate-700 dark:text-slate-300">
                  {formatCurrency(summary.investment.targetAmount)}
                </span>
              </p>
            </div>
            <Progress value={investmentProgress} indicatorClassName="bg-brand-green-500" />
          </CardContent>
        </Card>

        {hasBudgets && (
          <BudgetSection budgets={summary.budgets!} monthTitle={formatMonthTitle(summary.month.year, summary.month.month)} />
        )}
      </div>

      <SummaryDetailDialog
        open={openDialog === 'receitas'}
        onOpenChange={(open) => setOpenDialog(open ? 'receitas' : null)}
        title="Receitas do mês"
        items={items.incomes}
        total={summary.totalIncome}
        valueColor="text-brand-green-700 dark:text-brand-green-400"
        href="/dashboard/receitas"
      />

      <SummaryDetailDialog
        open={openDialog === 'retirada'}
        onOpenChange={(open) => setOpenDialog(open ? 'retirada' : null)}
        title="Retirado para a PF"
        items={payoutItems.map((p) => ({ id: p.id, name: p.name, amount: p.amount }))}
        total={payouts?.out ?? 0}
        valueColor="text-sky-700 dark:text-sky-300"
        href="/dashboard/fluxo"
      />

      <SummaryDetailDialog
        open={openDialog === 'despesas'}
        onOpenChange={(open) => setOpenDialog(open ? 'despesas' : null)}
        title="Despesas do mês"
        items={items.expenses}
        total={summary.totalExpenses}
        valueColor="text-orange-800 dark:text-orange-300"
        href="/dashboard/despesas"
        groupByCategory
      />

      <SummaryDetailDialog
        open={openDialog === 'doacoes'}
        onOpenChange={(open) => setOpenDialog(open ? 'doacoes' : null)}
        title="Doações do mês"
        items={items.donations}
        total={summary.totalDonations}
        valueColor="text-rose-700 dark:text-rose-300"
        href="/dashboard/doacoes"
      />

      <BalanceDetailDialog
        open={openDialog === 'saldo'}
        onOpenChange={(open) => setOpenDialog(open ? 'saldo' : null)}
        totalIncome={summary.totalIncome}
        totalExpenses={summary.totalExpenses}
        totalDonations={summary.totalDonations}
        totalInvested={summary.investment.totalInvested}
        balance={summary.balance}
        pockets={summary.pockets}
      />

      <SummaryDetailDialog
        open={openDialog === 'fatura'}
        onOpenChange={(open) => setOpenDialog(open ? 'fatura' : null)}
        title="Fatura do cartão"
        items={creditCardItems}
        total={summary.creditCardBill.total}
        valueColor="text-brand-700 dark:text-brand-300"
        href="/dashboard/despesas?tab=cartoes"
        emptyMessage="Nenhum lançamento pendente no cartão"
      />

      <SummaryDetailDialog
        open={openDialog === 'investimentos'}
        onOpenChange={(open) => setOpenDialog(open ? 'investimentos' : null)}
        title="Aportes do mês"
        items={items.investments}
        total={summary.investment.totalInvested}
        valueColor="text-brand-green-700 dark:text-brand-green-400"
        href="/dashboard/investimentos"
        emptyMessage="Nenhum aporte registrado"
      />

    </>
  );
}
