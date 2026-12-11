'use client';

import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { Logo } from '@/components/brand/logo';
import { Sidebar } from '@/components/layout/sidebar';
import { MobileNav } from '@/components/layout/mobile-nav';
import { MonthPicker } from '@/components/layout/month-picker';
import { SpaceSwitcher } from '@/components/spaces/space-switcher';
import { MonthProvider } from '@/hooks/use-month';
import { useAuth } from '@/hooks/use-auth';
import { ApiError } from '@/lib/api';
import { TrialBanner } from '@/components/billing/trial-banner';
import { CloseMonthControl } from '@/components/dashboard/close-month-banner';
import { ClosedMonthEditBanner } from '@/components/dashboard/closed-month-edit-banner';
import { AssistantHeaderButton } from '@/components/assistant/assistant-header-button';
import { AssistantProvider } from '@/providers/assistant-provider';
import { QuickAddProvider } from '@/components/despesas/quick-expense-dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { AppShellSkeleton } from '@/components/layout/page-skeletons';
import { LaunchShortcutHandler } from '@/components/pwa/launch-shortcut-handler';
import { PullToRefresh } from '@/components/native/pull-to-refresh';
import { SwipeNavigation } from '@/components/native/swipe-navigation';
import { HideValuesButton } from '@/components/privacy/hide-values-button';
import { useValuesHidden } from '@/hooks/use-values-hidden';

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { data: user, isPending, error, refetch } = useAuth();
  const router = useRouter();
  const { hidden: valuesHidden } = useValuesHidden();
  const sentToSubscription = useRef(false);
  const hasAccess = !!user?.billing?.hasAccess;

  useEffect(() => {
    if (!user || hasAccess || sentToSubscription.current) return;
    sentToSubscription.current = true;
    router.replace('/assinatura');
  }, [user, hasAccess, router]);

  if (!user) {
    const unauthorized = error instanceof ApiError && error.status === 401;
    if (isPending || unauthorized) return <AppShellSkeleton />;

    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-white px-4 text-center dark:bg-[#020618]">
        <p className="text-sm text-slate-600 dark:text-slate-400">Não foi possível carregar sua conta.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:text-slate-200 dark:hover:bg-white/[0.06]"
        >
          Tentar novamente
        </button>
      </div>
    );
  }

  if (!hasAccess) return null;

  const { billing } = user;
  const firstName = user.name.trim().split(/\s+/)[0] || user.name;

  return (
    <MonthProvider>
      <AssistantProvider>
      <QuickAddProvider>
      <LaunchShortcutHandler />
      <PullToRefresh />
      <SwipeNavigation />
      {/* A key remonta o app ao ligar/desligar "ocultar valores", para todo valor formatado refletir a escolha. */}
      <div key={valuesHidden ? 'valores-ocultos' : 'valores-visiveis'} className="relative flex min-h-screen bg-[#f3f6f8] bg-app-glow dark:bg-[#020618] md:h-screen md:overflow-hidden">
        <Sidebar />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-x-clip md:overflow-hidden">
          <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 px-3 pt-mobile-header pb-2 backdrop-blur-xl md:px-6 md:py-3 dark:border-white/[0.08] dark:bg-[#020618]/80">
            <div className="flex items-center justify-between gap-2 md:flex-wrap md:gap-x-2 md:gap-y-2">
              <div className="flex shrink-0 items-center gap-2 md:min-w-0">
                <Logo size={24} className="h-6 w-6 shrink-0 md:hidden dark:hidden" />
                <Logo variant="isologo" size={22} className="hidden h-5 w-auto shrink-0 dark:block md:dark:hidden" />
                <span className="sr-only md:hidden">Finzup</span>
                <p className="hidden truncate text-sm text-slate-600 md:block dark:text-slate-300">
                  Olá, <span className="font-semibold text-slate-900 dark:text-white">{firstName}</span>
                </p>
              </div>
              <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-1.5 sm:gap-2 md:flex-none md:flex-wrap">
                <div className="hidden md:block">
                  <TrialBanner billing={billing} />
                </div>
                <SpaceSwitcher className="h-11 min-w-0 flex-1 overflow-hidden whitespace-nowrap text-xs sm:w-auto sm:min-w-[11rem] sm:flex-none sm:text-sm md:h-8 [&>span]:min-w-0 [&>span]:truncate" />
                <MonthPicker compact />
                <div className="hidden items-center gap-1.5 md:flex sm:gap-2">
                  <CloseMonthControl />
                </div>
                <HideValuesButton />
                <AssistantHeaderButton />
              </div>
            </div>
          </header>
          <main className="min-h-0 flex-1 overflow-x-clip md:overflow-hidden">
            <ScrollArea className="h-full bg-transparent p-4 pb-mobile-nav md:p-8 md:pb-8">
              <ClosedMonthEditBanner />
              {children}
            </ScrollArea>
          </main>
        </div>
        <MobileNav />
      </div>
      </QuickAddProvider>
      </AssistantProvider>
    </MonthProvider>
  );
}
