'use client';

import { Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { AssistantChat } from '@/components/assistant/assistant-chat';
import { useAuth } from '@/hooks/use-auth';
import { cn } from '@/lib/utils';
import { glassSurfaceClassName } from '@/lib/glass';

export default function AssistentePage() {
  return (
    <Suspense fallback={null}>
      <AssistentePageContent />
    </Suspense>
  );
}

function AssistentePageContent() {
  const searchParams = useSearchParams();
  const initialQuery = searchParams.get('q') ?? '';
  const { data: user } = useAuth();

  return (
    <div className="relative mx-auto max-w-3xl">
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden rounded-3xl" aria-hidden>
        <div className="absolute top-0 right-0 h-[360px] w-[360px] translate-x-1/4 -translate-y-1/4 rounded-full bg-brand-500/20 blur-3xl" />
        <div className="absolute bottom-0 left-0 h-[280px] w-[280px] -translate-x-1/4 translate-y-1/4 rounded-full bg-brand-green-500/12 blur-3xl" />
      </div>

      <div
        className={cn(
          'overflow-hidden rounded-[1.25rem]',
          glassSurfaceClassName,
          'shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_rgba(15,23,42,0.05)] dark:shadow-[0_8px_32px_rgb(2_6_23/0.4),inset_0_1px_0_rgb(255_255_255/0.06)]',
        )}
      >
        <div className="relative border-b border-slate-200 px-4 py-3.5 sm:px-5 dark:border-white/[0.08]">
          <div className="pointer-events-none absolute inset-0 opacity-[0.4] [background-image:linear-gradient(rgba(148,163,184,0.05)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.05)_1px,transparent_1px)] [background-size:40px_40px] [mask-image:linear-gradient(to_bottom,black,transparent)]" aria-hidden />

          <div className="relative flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="brand-gradient-bg relative flex h-9 w-9 items-center justify-center rounded-full text-white shadow-md shadow-brand-500/30">
                <Sparkles className="h-4 w-4" aria-hidden />
                <span className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-brand-green-400 dark:border-slate-950" />
              </div>
              <div className="leading-tight">
                <h1 className="text-sm font-semibold text-slate-900 sm:text-base dark:text-white">Finzup Assistente</h1>
                <p className="flex items-center gap-1.5 text-[11px] text-brand-green-400">
                  <span className="h-1.5 w-1.5 rounded-full bg-brand-green-400" />
                  Online · lê o seu mês agora
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <span className="hidden rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-[10px] font-bold tracking-wider text-slate-500 uppercase sm:inline dark:border-white/[0.08] dark:bg-white/[0.04] dark:text-slate-400">
                Seus dados
              </span>
              <div className="flex items-center gap-1.5 rounded-full border border-brand-500/30 bg-brand-500/10 px-3 py-1.5">
                <Sparkles className="h-3.5 w-3.5 text-brand-400" aria-hidden />
                <span className="text-sm font-bold leading-none text-slate-900 dark:text-white">
                  {user?.aiCredits?.balance ?? 0}
                </span>
                <span className="text-[10px] font-semibold tracking-wide text-brand-300 uppercase">
                  créditos
                </span>
              </div>
            </div>
          </div>
        </div>

        <div>
          <AssistantChat initialQuery={initialQuery} />
        </div>
      </div>
    </div>
  );
}
