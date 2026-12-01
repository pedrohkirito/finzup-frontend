'use client';

import { ExportButton } from '@/components/export/export-button';
import { useMonthStore } from '@/hooks/use-month';
import { useMonthReport } from '@/hooks/use-month-summary';
import { formatMonth } from '@/lib/utils';
import { ReportOverview } from '@/components/reports/report-overview';
import { ReportAlerts } from '@/components/reports/report-alerts';
import { ReportIncomeExpenseChart } from '@/components/reports/report-income-expense-chart';
import { ReportIncomeByItemChart } from '@/components/reports/report-income-by-item-chart';
import { ReportInvestment } from '@/components/reports/report-investment';
import { ReportMonthlyTrendChart } from '@/components/reports/report-monthly-trend-chart';
import { useBusinessEnabled, useBusinessView, useScopeFilter, useScopeLabel } from '@/hooks/use-finance-scope';
import { AccountantNotice } from '@/components/legal/regulatory-notice';
import { PageHeader } from '@/components/layout/page-header';

export default function RelatoriosPage() {
  const { selectedMonthId } = useMonthStore();
  const [scope] = useScopeFilter();
  const scopeLabel = useScopeLabel();
  const business = useBusinessView();
  const businessEnabled = useBusinessEnabled();
  const { data: report, isLoading } = useMonthReport(selectedMonthId, scope);

  if (!selectedMonthId || isLoading) {
    return (
      <div className="flex h-48 items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
      </div>
    );
  }

  if (!report) return null;

  const hasData =
    report.overview.totalIncome > 0 ||
    report.overview.totalExpenses > 0 ||
    report.overview.totalDonations > 0 ||
    report.investment.totalInvested > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Relatórios"
        description={
          <>
            {business ? 'Visão gerencial de ' : 'Análise detalhada de '}
            {formatMonth(report.month.year, report.month.month)}
            {scopeLabel ? ` · ${scopeLabel}` : ''}
          </>
        }
        actions={<ExportButton />}
      />

      {(business || (businessEnabled && scope === 'all')) && (
        <details className="text-sm text-slate-500">
          <summary className="cursor-pointer">Nota para o contador</summary>
          <div className="mt-2">
            <AccountantNotice />
          </div>
        </details>
      )}

      {!hasData && (
        <div className="rounded-2xl border border-dashed border-slate-200 bg-slate-50 px-6 py-10 text-center dark:border-white/[0.08] dark:bg-white/[0.03]">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Este mês ainda não tem lançamentos. Adicione receitas e despesas para ver os relatórios.
          </p>
        </div>
      )}

      <ReportOverview
        overview={report.overview}
        investment={report.investment}
        creditCardBill={report.creditCardBill}
        expenseByType={report.expenseByType}
        expenses={report.items.expenses}
        paymentMethods={report.paymentMethods}
      >
        <div className="grid gap-3 md:grid-cols-2">
          <ReportIncomeExpenseChart
            totalIncome={report.overview.totalIncome}
            totalExpenses={report.overview.totalExpenses}
            totalDonations={report.overview.totalDonations}
            totalInvested={report.investment.totalInvested}
          />
          <ReportIncomeByItemChart incomes={report.items.incomes} />
        </div>
      </ReportOverview>

      {report.alerts.length > 0 && <ReportAlerts alerts={report.alerts} />}

      <section className="rounded-[1.25rem] border border-slate-200/70 bg-white px-4 py-4 shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_rgba(15,23,42,0.05)] dark:border-white/10 dark:bg-white/[0.05] dark:shadow-none">
        <h2 className="text-sm font-medium text-slate-800 dark:text-slate-100">Investimento e tendência</h2>
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          <ReportInvestment investment={report.investment} items={report.items.investments} />
          <ReportMonthlyTrendChart monthlyTrend={report.monthlyTrend} />
        </div>
      </section>
    </div>
  );
}
