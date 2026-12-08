'use client';

import { ExportButton } from '@/components/export/export-button';
import { PageHeader } from '@/components/layout/page-header';
import { useMonthStore } from '@/hooks/use-month';
import { useMonthSummary } from '@/hooks/use-month-summary';
import { SummaryCards } from '@/components/dashboard/summary-cards';
import { OnboardingChecklist } from '@/components/onboarding/onboarding-checklist';
import { TipsStrip } from '@/components/dashboard/tips-strip';
import { ReceivablesCard } from '@/components/dashboard/receivables-card';
import { NetWorthCard } from '@/components/patrimonio/net-worth-card';
import { SettlementSessionCard, settlementQueryOptions } from '@/components/baby-steps/settlement-session';
import { useQuery } from '@tanstack/react-query';
import { useBabySteps } from '@/hooks/use-baby-steps';
import { useNetWorth } from '@/hooks/use-net-worth';
import { useReceivables } from '@/hooks/use-receivables';
import { ScopeBreakdownCard } from '@/components/dashboard/scope-breakdown-card';
import { MonthActionsMenu } from '@/components/dashboard/month-actions-menu';
import { TrialBanner } from '@/components/billing/trial-banner';
import { useAuth } from '@/hooks/use-auth';
import { useBusinessEnabled, useMethodVisible, useScopeFilter, useScopeLabel } from '@/hooks/use-finance-scope';
import { DashboardHomeSkeleton } from '@/components/layout/page-skeletons';
import { InstallAppBanner } from '@/components/pwa/install-app';

export default function DashboardPage() {
  const { selectedMonthId } = useMonthStore();
  const [scope] = useScopeFilter();
  const scopeLabel = useScopeLabel();
  const businessEnabled = useBusinessEnabled();
  const methodVisible = useMethodVisible();
  const { data: user } = useAuth();
  const { data: summary, isLoading } = useMonthSummary(selectedMonthId, scope);
  // Dispara as consultas dos cards junto com o resumo (antes só começavam depois dele).
  useBabySteps();
  const settlement = settlementQueryOptions(selectedMonthId);
  useQuery({ ...settlement, enabled: settlement.enabled && methodVisible });
  useNetWorth('6');
  useReceivables();

  if (!selectedMonthId || isLoading) {
    return <DashboardHomeSkeleton />;
  }

  if (!summary) return null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Resumo do mês"
        description={scopeLabel ? `Visão geral das suas finanças · ${scopeLabel}` : 'Visão geral das suas finanças'}
        actions={
          <>
            {user?.billing && (
              <div className="md:hidden">
                <TrialBanner billing={user.billing} />
              </div>
            )}
            <ExportButton />
            <MonthActionsMenu className="md:hidden" />
          </>
        }
      />
      <InstallAppBanner position="top" />
      <OnboardingChecklist />
      {methodVisible && <SettlementSessionCard monthId={selectedMonthId} />}
      <SummaryCards summary={summary} />
      <NetWorthCard />
      <ReceivablesCard />
      {businessEnabled && scope === 'all' && summary.scopeBreakdown && (
        <ScopeBreakdownCard breakdown={summary.scopeBreakdown} spaces={summary.spaceBreakdown} />
      )}
      <TipsStrip />
      <InstallAppBanner position="bottom" />
    </div>
  );
}
