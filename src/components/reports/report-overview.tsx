'use client';

import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { formatCurrency } from '@/lib/utils';
import type { MonthReport, MonthSummary } from '@/types';
import { ReportIncomeCompositionChart } from './report-income-composition-chart';
import { ReportExpenseTypeBreakdown } from './report-expense-type-breakdown';
import { ReportPaymentMethods } from './report-payment-methods';
import { ReportTopExpenses } from './report-top-expenses';
import { CHART_COLORS } from './chart-utils';

type Props = {
  overview: MonthReport['overview'];
  investment: MonthReport['investment'];
  creditCardBill: MonthSummary['creditCardBill'];
  expenseByType: MonthReport['expenseByType'];
  expenses: MonthReport['items']['expenses'];
  paymentMethods: MonthReport['paymentMethods'];
  children?: React.ReactNode;
};

type OverviewCardItem = {
  title: string;
  value: number;
};

export function ReportOverview({
  overview,
  investment,
  creditCardBill,
  expenseByType,
  expenses,
  paymentMethods,
  children,
}: Props) {
  const { totalIncome, totalExpenses, totalDonations } = overview;
  const hasIncome = totalIncome > 0;
  const hasExpenses = totalExpenses > 0;

  const summaryItems: OverviewCardItem[] = [
    {
      title: 'Receitas',
      value: totalIncome,
    },
    {
      title: 'Despesas',
      value: totalExpenses,
    },
    {
      title: 'Doações',
      value: totalDonations,
    },
    {
      title: 'Fatura',
      value: creditCardBill.total,
    },
    {
      title: 'Investimentos',
      value: investment.totalInvested,
    },
  ];

  const expenseDistributionItems = expenseByType.map((item, index) => ({
    label: item.label,
    value: item.amount,
    pct: item.percentage,
    fillColor: CHART_COLORS[index % CHART_COLORS.length],
  }));

  const fixedExpenses = expenseByType.find((item) => item.key === 'fixa')?.amount ?? 0;
  const financingExpenses = expenseByType.find((item) => item.key === 'financiamento')?.amount ?? 0;
  const otherExpenses = expenseByType
    .filter((item) => item.key !== 'fixa' && item.key !== 'financiamento')
    .reduce((sum, item) => sum + item.amount, 0);
  const investedAmount = investment.totalInvested;
  const remainingBalance =
    totalIncome - fixedExpenses - financingExpenses - otherExpenses - totalDonations - investedAmount;

  const incomeAllocationItems = [
    {
      label: 'Despesas fixas',
      value: fixedExpenses,
      fillColor: '#ea580c',
    },
    {
      label: 'Financiamentos',
      value: financingExpenses,
      fillColor: '#7c3aed',
    },
    {
      label: 'Outras despesas',
      value: otherExpenses,
      fillColor: '#f97316',
    },
    {
      label: 'Doações',
      value: totalDonations,
      fillColor: '#0284c7',
    },
    {
      label: 'Investimentos',
      value: investedAmount,
      fillColor: '#059669',
    },
    {
      label: 'Saldo',
      value: remainingBalance,
      fillColor: '#64748b',
    },
  ].map((item) => ({
    ...item,
    pct: hasIncome ? (item.value / totalIncome) * 100 : 0,
  }));

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3 lg:grid-cols-5">
        {summaryItems.map(({ title, value }) => (
          <div key={title}>
            <p className="text-xs text-slate-500">{title}</p>
            <p className="text-lg font-semibold tabular-nums text-slate-900 dark:text-white">
              {formatCurrency(value)}
            </p>
          </div>
        ))}
      </div>

      {hasIncome && (
        <Card>
          <CardHeader className="px-4 pt-4 pb-1">
            <CardTitle className="text-sm font-medium text-slate-700 dark:text-slate-200">
              Para onde foi a receita
            </CardTitle>
          </CardHeader>
          <CardContent className="px-4 pt-2 pb-4">
            <ReportIncomeCompositionChart
              items={incomeAllocationItems.map((item) => ({
                label: item.label,
                pct: item.pct,
                value: item.value,
                color: item.fillColor,
              }))}
            />
          </CardContent>
        </Card>
      )}

      {hasExpenses && expenseDistributionItems.length > 0 && (
        <details className="rounded-xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-white/[0.03]">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-100">
            Despesas
          </summary>
          <div className="space-y-6 px-4 pb-4">
            <ReportIncomeCompositionChart
              items={expenseDistributionItems.map((item) => ({
                label: item.label,
                pct: item.pct,
                value: item.value,
                color: item.fillColor,
              }))}
            />
            <ReportExpenseTypeBreakdown expenses={expenses} expenseByType={expenseByType} />
            <div className="grid gap-6 lg:grid-cols-2">
              <ReportPaymentMethods paymentMethods={paymentMethods} embedded />
              <ReportTopExpenses expenses={expenses} embedded />
            </div>
          </div>
        </details>
      )}

      {children && (
        <details className="rounded-xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-white/[0.03]">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium text-slate-800 dark:text-slate-100">
            Outros gráficos
          </summary>
          <div className="px-4 pb-4">{children}</div>
        </details>
      )}
    </div>
  );
}
