'use client';

import Link from 'next/link';
import { redirect } from 'next/navigation';
import {
  CheckCircle2,
  Lock,
  CircleOff,
  SlidersHorizontal,
} from 'lucide-react';
import { MethodConfigCard } from '@/components/baby-steps/method-config-card';
import { formatCurrency } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/layout/page-header';
import { Progress } from '@/components/ui/progress';
import { useBabySteps } from '@/hooks/use-baby-steps';
import { cn } from '@/lib/utils';
import { BABY_STEPS_ENABLED } from '@/lib/feature-flags';
import { MethodPageSkeleton } from '@/components/layout/page-skeletons';
import { useMethodVisible } from '@/hooks/use-finance-scope';
import { useSpaceSelection } from '@/hooks/use-spaces';

export default function MetodoPage() {
  const { data: state, isLoading } = useBabySteps();
  const methodVisible = useMethodVisible();
  const [, setSelection] = useSpaceSelection();

  if (!BABY_STEPS_ENABLED) {
    redirect('/dashboard');
  }

  if (!methodVisible) {
    return (
      <div className="mx-auto max-w-3xl space-y-6">
        <PageHeader title="Método Finzup" description="O Método organiza a vida pessoal: dízimo, dívidas, reserva e metas." />
        <Card>
          <CardContent className="space-y-4 pt-6">
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Você está vendo uma empresa. O Método usa só as finanças do espaço Pessoal.
            </p>
            <Button onClick={() => setSelection('personal')}>Abrir o espaço Pessoal</Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (isLoading || !state) {
    return <MethodPageSkeleton />;
  }

  const current = state.steps.find((s) => s.status === 'current');

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Método Finzup"
        description="Um passo de cada vez, do seu jeito: as etapas e os princípios são opcionais e ajustáveis."
        actions={
          <Button asChild variant="outline" size="sm">
            <a href="#configurar">
              <SlidersHorizontal className="h-4 w-4" /> Configurar
            </a>
          </Button>
        }
      />

      <div className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-lg font-semibold text-slate-900 dark:text-white">
              {current ? `Passo ${current.step} — ${current.shortTitle}` : 'Nenhuma etapa ligada'}
            </p>
            <p className="text-sm text-slate-500">Próximo: {state.nextAction.label}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="outline">
              <Link href={state.nextAction.href}>{state.nextAction.label}</Link>
            </Button>
          </div>
        </div>
        <Progress value={state.progressPercent} className="h-1.5" aria-label={`${state.progressPercent}% da jornada`} />
      </div>

      <div className="space-y-3">
        <h2 className="text-sm font-medium text-slate-500">
          Jornada ({state.steps.filter((s) => s.enabled).length} de {state.steps.length} etapas ligadas)
        </h2>
        {state.steps.map((step) => (
          <div
            key={step.step}
            className={cn(
              'flex gap-3 rounded-2xl border p-4',
              step.status === 'current' &&
                'brand-gradient-border shadow-sm dark:shadow-lg dark:shadow-brand-500/10',
              step.status === 'completed' &&
                'border-brand-green-200 bg-brand-green-50/50 dark:border-brand-green-500/20 dark:bg-brand-green-500/[0.06]',
              step.status === 'locked' &&
                'border-slate-200 bg-slate-50/50 opacity-75 dark:border-white/[0.06] dark:bg-white/[0.02] dark:opacity-60',
              step.status === 'disabled' &&
                'border-dashed border-slate-200 opacity-60 dark:border-white/[0.08] dark:opacity-50',
            )}
          >
            <div className="shrink-0">
              {step.status === 'completed' && (
                <span className="icon-chip bg-brand-green-500/15 text-brand-green-700 dark:text-brand-green-400">
                  <CheckCircle2 className="h-5 w-5" />
                </span>
              )}
              {step.status === 'current' && (
                <span className="icon-chip brand-gradient-bg text-sm font-bold text-white shadow-sm">
                  {step.step}
                </span>
              )}
              {step.status === 'locked' && (
                <span className="icon-chip bg-slate-100 text-slate-400 dark:bg-white/[0.05] dark:text-slate-500">
                  <Lock className="h-4 w-4" />
                </span>
              )}
              {step.status === 'disabled' && (
                <span className="icon-chip bg-slate-100 text-slate-400 dark:bg-white/[0.05] dark:text-slate-500">
                  <CircleOff className="h-4 w-4" />
                </span>
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1">
              <div className="flex flex-wrap items-baseline gap-2">
                <p className="font-semibold text-slate-900 dark:text-white">
                  Passo {step.step}: {step.status === 'disabled' ? step.shortTitle : step.title}
                </p>
                {step.status === 'current' && (
                  <span className="text-xs text-slate-500">Atual</span>
                )}
              </div>
              <p className="text-sm text-slate-600 dark:text-slate-400">{step.description}</p>
              {step.status === 'disabled' && (
                <p className="text-xs text-slate-500">
                  Desligada por você — o Método pula esta etapa.{' '}
                  <a href="#configurar" className="font-medium text-brand-600 underline-offset-2 hover:underline dark:text-brand-400">
                    Religar
                  </a>
                </p>
              )}
            </div>
          </div>
        ))}
      </div>

      {state.blockers.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">O que ainda trava o avanço</CardTitle>
          </CardHeader>
          <CardContent>
            <ul className="list-inside list-disc space-y-1 text-sm text-slate-600 dark:text-slate-400">
              {state.blockers.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Onde fazer cada parte</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-2 text-sm sm:grid-cols-2">
          <Link
            href="/dashboard/investimentos?tab=reserva"
            className="rounded-xl bg-slate-50 p-3 transition-colors hover:bg-slate-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]"
          >
            <p className="font-medium text-slate-900 dark:text-white">Reserva de emergência</p>
            <p className="text-slate-500 dark:text-slate-400">Investimentos → Reserva</p>
          </Link>
          <Link
            href="/dashboard/despesas"
            className="rounded-xl bg-slate-50 p-3 transition-colors hover:bg-slate-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]"
          >
            <p className="font-medium text-slate-900 dark:text-white">Bola de neve de dívidas</p>
            <p className="text-slate-500 dark:text-slate-400">Despesas (quando houver dívidas)</p>
          </Link>
          <Link
            href="/dashboard/investimentos?tab=casa"
            className="rounded-xl bg-slate-50 p-3 transition-colors hover:bg-slate-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]"
          >
            <p className="font-medium text-slate-900 dark:text-white">Entrada da casa</p>
            <p className="text-slate-500 dark:text-slate-400">Investimentos → Casa</p>
          </Link>
          <Link
            href="/dashboard/investimentos?tab=aportes"
            className="rounded-xl bg-slate-50 p-3 transition-colors hover:bg-slate-100 dark:bg-white/[0.04] dark:hover:bg-white/[0.07]"
          >
            <p className="font-medium text-slate-900 dark:text-white">
              {state.metrics.investTargetPercent != null ? `Investir ${state.metrics.investTargetPercent}%` : 'Aportes'}
            </p>
            <p className="text-slate-500 dark:text-slate-400">Investimentos → Aportes</p>
          </Link>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Metas do mês</CardTitle>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Sobre a renda pessoal de {formatCurrency(state.goals.income)}, com os princípios e etapas que você mantém ligados.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {state.goals.items.length === 0 && (
            <p className="text-sm text-slate-500 dark:text-slate-400">Nenhuma fatia fixa ligada: a renda inteira fica livre para o seu plano.</p>
          )}
          {state.goals.items.map((g) => {
            const done = g.key === 'tithe' ? state.metrics.donationsTotal : g.key === 'invest' ? state.metrics.totalInvested : null;
            return (
              <div key={g.key} className="space-y-1.5">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-medium text-slate-800 dark:text-slate-100">
                    {g.label} <span className="font-normal text-slate-500">· {g.percent}%</span>
                  </span>
                  <span className="tabular-nums text-slate-700 dark:text-slate-200">
                    {done != null ? `${formatCurrency(done)} de ` : ''}
                    {formatCurrency(g.amount)}
                  </span>
                </div>
              </div>
            );
          })}
          <div className="flex items-baseline justify-between gap-2 rounded-xl bg-slate-50 px-3 py-2.5 text-sm dark:bg-white/[0.04]">
            <span className="text-slate-600 dark:text-slate-300">Livre para custo de vida e o resto do plano ({state.goals.freePercent}%)</span>
            <span className="font-semibold tabular-nums text-slate-900 dark:text-white">{formatCurrency(state.goals.freeAmount)}</span>
          </div>
          {state.config.principles.some((p) => p.key === 'no_credit_card' && p.enabled) && (
            <p className="text-xs text-slate-500 dark:text-slate-400">Princípio ligado: não usar cartão de crédito.</p>
          )}
        </CardContent>
      </Card>

      <MethodConfigCard state={state} />
    </div>
  );
}
