'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, Check, PartyPopper } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import { useOnboarding, useOnboardingActions } from '@/hooks/use-onboarding';
import { cn } from '@/lib/utils';
import type { OnboardingStepId } from '@/types';

const STEP_COPY: Record<OnboardingStepId, { title: string; description: string; href: string; cta: string }> = {
  income: {
    title: 'Cadastre uma receita',
    description: 'Salário, freelas ou qualquer dinheiro que entra no mês.',
    href: '/dashboard/receitas',
    cta: 'Ir para Receitas',
  },
  expense: {
    title: 'Cadastre uma despesa',
    description: 'Comece por uma conta do dia a dia, como aluguel ou mercado.',
    href: '/dashboard/despesas',
    cta: 'Ir para Despesas',
  },
  budget: {
    title: 'Defina o orçamento de uma categoria',
    description: 'Escolha quanto você quer gastar por mês em uma categoria.',
    href: '/dashboard/categorias?visao=orcamento',
    cta: 'Definir orçamento',
  },
  cashflow: {
    title: 'Veja o fluxo de caixa',
    description: 'Acompanhe dia a dia o que entra, o que sai e quanto sobra.',
    href: '/dashboard/fluxo',
    cta: 'Abrir fluxo de caixa',
  },
  assistant: {
    title: 'Converse com o assistente',
    description: 'Pergunte sobre suas finanças ou peça para lançar algo por você.',
    href: '/dashboard/assistente',
    cta: 'Abrir assistente',
  },
};

export function OnboardingChecklistSkeleton() {
  return (
    <Card className="space-y-4 p-4 sm:p-5" role="status" aria-busy="true">
      <span className="sr-only">Carregando primeiros passos</span>
      <div className="flex items-center justify-between gap-3">
        <Skeleton className="h-5 w-40" />
        <Skeleton className="h-4 w-16" />
      </div>
      <Skeleton className="h-2 w-full rounded-full" />
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="flex items-center gap-3">
            <Skeleton className="h-6 w-6 shrink-0 rounded-full" />
            <Skeleton className="h-4 w-56 max-w-full" />
          </div>
        ))}
      </div>
    </Card>
  );
}

/** Card do painel: checklist de primeiros passos com barra de progresso. Some depois de concluído ou pulado. */
export function OnboardingChecklist() {
  const { data, isLoading } = useOnboarding();
  const { visit, complete, dismiss } = useOnboardingActions();
  const [celebrating, setCelebrating] = useState(false);
  const [closed, setClosed] = useState(false);

  const allDone = data?.status === 'pending' && data.allDone;
  const completeNow = complete.mutate;

  useEffect(() => {
    if (!allDone) return;
    setCelebrating(true);
    completeNow();
  }, [allDone, completeNow]);

  if (isLoading) return <OnboardingChecklistSkeleton />;
  if (!data || closed) return null;

  if (celebrating) {
    return (
      <Card className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
        <div className="flex items-start gap-3">
          <div className="icon-chip bg-brand-green-50 text-brand-green-600 dark:bg-brand-green-500/15 dark:text-brand-green-400">
            <PartyPopper className="h-4 w-4" aria-hidden />
          </div>
          <div>
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Parabéns, você completou os primeiros passos!</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Agora é só manter os lançamentos em dia. Você pode refazer o guia quando quiser, em Configurações.
            </p>
          </div>
        </div>
        <Button size="sm" variant="outline" onClick={() => setClosed(true)}>
          Fechar
        </Button>
      </Card>
    );
  }

  if (data.status !== 'pending') return null;

  const percent = Math.round((data.doneCount / data.total) * 100);

  return (
    <Card className="space-y-4 p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">Primeiros passos</h2>
          <p className="text-sm text-slate-500 dark:text-slate-400">Cinco passos rápidos para você se acostumar com a Finzup.</p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          className="shrink-0 text-slate-500"
          disabled={dismiss.isPending}
          onClick={() => dismiss.mutate()}
        >
          Pular
        </Button>
      </div>

      <div className="space-y-1.5">
        <div className="flex items-center justify-between text-xs font-medium text-slate-500 dark:text-slate-400">
          <span>
            {data.doneCount} de {data.total}
          </span>
          <span>{percent}%</span>
        </div>
        <Progress value={percent} className="h-2" aria-label="Progresso dos primeiros passos" />
      </div>

      <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
        {data.steps.map((step) => {
          const copy = STEP_COPY[step.id];
          return (
            <li key={step.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
              <span
                className={cn(
                  'flex h-6 w-6 shrink-0 items-center justify-center rounded-full border',
                  step.done
                    ? 'border-brand-green-500 bg-brand-green-500 text-white'
                    : 'border-slate-300 text-transparent dark:border-white/20',
                )}
                aria-hidden
              >
                <Check className="h-3.5 w-3.5" />
              </span>
              <div className="min-w-0 flex-1">
                <p
                  className={cn(
                    'text-sm font-medium text-slate-900 dark:text-white',
                    step.done && 'text-slate-400 line-through dark:text-slate-500',
                  )}
                >
                  {copy.title}
                  <span className="sr-only">{step.done ? ' (feito)' : ' (pendente)'}</span>
                </p>
                {!step.done && <p className="text-xs text-slate-500 dark:text-slate-400">{copy.description}</p>}
              </div>
              {!step.done && (
                <Button asChild size="sm" variant="outline" className="shrink-0">
                  <Link
                    href={copy.href}
                    aria-label={copy.cta}
                    onClick={() => {
                      if (step.source === 'manual') visit.mutate(step.id);
                    }}
                  >
                    <span className="hidden sm:inline">{copy.cta}</span>
                    <ArrowRight className="h-4 w-4 sm:ml-1.5" aria-hidden />
                  </Link>
                </Button>
              )}
            </li>
          );
        })}
      </ul>
    </Card>
  );
}
