'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { BABY_STEPS_ENABLED } from '@/lib/feature-flags';

const steps = [
  {
    title: 'Cadastre suas receitas',
    description:
      'Adicione salário, freelances e outras fontes de renda. Marque "Repetir todo mês" para copiar automaticamente.',
    href: '/dashboard/receitas',
    cta: 'Ir para Receitas',
  },
  {
    title: 'Ajuste suas despesas',
    description:
      'Preencha despesas fixas e cadastre parcelamentos para ter uma visão real do seu mês.',
    href: '/dashboard/despesas',
    cta: 'Ir para Despesas',
  },
  ...(BABY_STEPS_ENABLED
    ? [{
        title: 'Descubra seu Baby Step',
        description:
          'Informe sua reserva e veja em qual passo do Método Finzup você está — e qual a próxima ação.',
        href: '/dashboard/metodo',
        cta: 'Ver o Método',
      }]
    : [{
        title: 'Defina sua meta de investimento',
        description: 'Quanto você quer guardar este mês? Acompanhe o progresso no resumo.',
        href: '/dashboard/investimentos',
        cta: 'Ir para Investimentos',
      }]),
];

export function useOnboardingTour() {
  const [step, setStep] = useState(0);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem('finzup-onboarding-done')) setVisible(true);
  }, []);

  const finish = () => {
    localStorage.setItem('finzup-onboarding-done', 'true');
    setVisible(false);
  };

  return {
    visible,
    step,
    total: steps.length,
    current: steps[step],
    next: () => setStep((value) => Math.min(value + 1, steps.length - 1)),
    isLast: step >= steps.length - 1,
    finish,
  };
}

export function OnboardingTipBody({
  tour,
}: {
  tour: ReturnType<typeof useOnboardingTour>;
}) {
  const current = tour.current;
  if (!current) return null;

  return (
    <div className="space-y-3">
      <p className="text-sm text-slate-600 dark:text-slate-400">{current.description}</p>
      <div className="flex flex-wrap gap-2">
        <Button asChild size="sm" variant="outline">
          <Link href={current.href}>{current.cta}</Link>
        </Button>
        {tour.isLast ? (
          <Button variant="ghost" size="sm" onClick={tour.finish}>Concluir</Button>
        ) : (
          <Button variant="ghost" size="sm" onClick={tour.next}>Próximo</Button>
        )}
        <Button variant="ghost" size="sm" onClick={tour.finish}>Pular</Button>
      </div>
    </div>
  );
}
