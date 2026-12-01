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
import { AssistantHeaderButton } from '@/components/assistant/assistant-header-button';
import { AssistantProvider } from '@/providers/assistant-provider';
import { ScrollArea } from '@/components/ui/scroll-area';

function ScreenSpinner() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-white dark:bg-[#020618]">
      <div className="h-8 w-8 animate-spin rounded-full border-4 border-brand-500 border-t-transparent" />
    </div>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { data: user, isPending, error, refetch } = useAuth();
  const router = useRouter();
  const sentToSubscription = useRef(false);
  const hasAccess = !!user?.billing?.hasAccess;

  useEffect(() => {
    if (!user || hasAccess || sentToSubscription.current) return;
    sentToSubscription.current = true;
    router.replace('/assinatura');
  }, [user, hasAccess, router]);

  if (!user) {
    const unauthorized = error instanceof ApiError && error.status === 401;
    if (isPending || unauthorized) return <ScreenSpinner />;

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
      <div className="flex min-h-screen bg-white bg-app-glow dark:bg-[#020618] md:h-screen md:overflow-hidden">
        <Sidebar />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
          <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 px-3 pt-mobile-header pb-2.5 backdrop-blur-xl md:px-6 md:py-3 dark:border-white/[0.08] dark:bg-[#020618]/80">
            <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
              <div className="flex min-w-0 items-center gap-2">
                <Logo size={24} className="h-6 w-6 shrink-0 md:hidden dark:hidden" />
                <Logo variant="isologo" size={22} className="hidden h-5 w-auto shrink-0 dark:block md:dark:hidden" />
                <p className="truncate text-sm font-semibold text-slate-900 md:hidden dark:text-white">Finzup</p>
                <p className="hidden truncate text-sm text-slate-600 md:block dark:text-slate-300">
                  Olá, <span className="font-semibold text-slate-900 dark:text-white">{firstName}</span>
                </p>
              </div>
              <div className="ml-auto flex flex-wrap items-center justify-end gap-1.5 sm:gap-2">
                <TrialBanner billing={billing} />
                <SpaceSwitcher className="h-8 w-[9.5rem] min-w-0 sm:w-auto sm:min-w-[11rem]" />
                <MonthPicker compact />
                <CloseMonthControl />
                <AssistantHeaderButton />
              </div>
            </div>
          </header>
          <main className="min-h-0 flex-1 overflow-hidden">
            <ScrollArea className="h-full bg-slate-50/70 p-4 pb-mobile-nav md:p-8 md:pb-8 dark:bg-transparent">
              {children}
            </ScrollArea>
          </main>
        </div>
        <MobileNav />
      </div>
      </AssistantProvider>
    </MonthProvider>
  );
}
