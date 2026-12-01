'use client';

import { useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { OnboardingTipBody, useOnboardingTour } from '@/components/onboarding/tour';
import { useAiSuggestionActions, useAiSuggestions } from '@/hooks/use-ai-suggestions';
import { useBabySteps } from '@/hooks/use-baby-steps';
import { useAssistant } from '@/providers/assistant-provider';
import { BABY_STEPS_ENABLED } from '@/lib/feature-flags';
import { cn } from '@/lib/utils';

const METHOD_TRIGGER_KEYS = new Set([
  'onboarding_discover_method',
  'onboarding_welcome_plan',
]);

type TipItem = {
  id: string;
  title: string;
  body: ReactNode;
  onDismiss?: () => void;
};

export function TipsStrip() {
  const tour = useOnboardingTour();
  const babySteps = useBabySteps();
  const { data: suggestions, isLoading } = useAiSuggestions();
  const { dismiss, act } = useAiSuggestionActions();
  const { openAssistant } = useAssistant();
  const [openId, setOpenId] = useState<string | null>(null);
  const [picked, setPicked] = useState(false);

  const visibleSuggestions = (BABY_STEPS_ENABLED
    ? suggestions
    : suggestions?.filter(
        (suggestion) =>
          !suggestion.triggerKey.startsWith('baby_step_') &&
          !METHOD_TRIGGER_KEYS.has(suggestion.triggerKey),
      )) ?? [];

  const currentStep = babySteps.data?.steps.find((step) => step.status === 'current');
  const items: TipItem[] = [];

  if (tour.visible && tour.current) {
    items.push({
      id: 'onboarding',
      title: `Começar (${tour.step + 1}/${tour.total}): ${tour.current.title}`,
      body: <OnboardingTipBody tour={tour} />,
    });
  }

  if (BABY_STEPS_ENABLED && babySteps.data) {
    items.push({
      id: 'method',
      title: currentStep
        ? `Método · passo ${currentStep.step}: ${currentStep.shortTitle}`
        : 'Método · nenhuma etapa ligada',
      body: (
        <div className="space-y-3">
          <Progress value={babySteps.data.progressPercent} className="h-1.5" />
          <Button asChild size="sm" variant="outline">
            <Link href={babySteps.data.nextAction.href}>{babySteps.data.nextAction.label}</Link>
          </Button>
        </div>
      ),
    });
  }

  for (const suggestion of visibleSuggestions) {
    items.push({
      id: suggestion.id,
      title: suggestion.title,
      onDismiss: () => void dismiss(suggestion.id),
      body: (
        <div className="space-y-3">
          <p className="text-sm text-slate-600 dark:text-slate-400">{suggestion.body}</p>
          <div className="flex flex-wrap gap-2">
            {suggestion.ctaHref && suggestion.ctaLabel && (
              <Button asChild size="sm" variant="outline">
                <Link href={suggestion.ctaHref} onClick={() => void act(suggestion.id)}>
                  {suggestion.ctaLabel}
                </Link>
              </Button>
            )}
            {suggestion.chatPrompt && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => {
                  void act(suggestion.id);
                  openAssistant({ query: suggestion.chatPrompt ?? undefined });
                }}
              >
                Conversar
              </Button>
            )}
          </div>
        </div>
      ),
    });
  }

  const firstId = items[0]?.id ?? null;

  useEffect(() => {
    if (picked || isLoading || !firstId) return;
    setOpenId(firstId);
    setPicked(true);
  }, [picked, isLoading, firstId]);

  if (!items.length) return null;

  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white dark:border-white/[0.08] dark:bg-white/[0.04]">
      <p className="px-4 py-3 text-sm font-medium text-slate-900 dark:text-white">Dicas</p>
      <ul>
        {items.map((item) => {
          const open = openId === item.id;
          return (
            <li key={item.id} className="border-t border-slate-100 dark:border-white/[0.06]">
              <div className="flex items-center">
                <button
                  type="button"
                  className="flex min-w-0 flex-1 items-center gap-2 px-4 py-2.5 text-left text-sm text-slate-700 dark:text-slate-200"
                  aria-expanded={open}
                  onClick={() => setOpenId(open ? null : item.id)}
                >
                  <ChevronDown className={cn('h-4 w-4 shrink-0 text-slate-400 transition-transform', open && 'rotate-180')} />
                  <span className="truncate">{item.title}</span>
                </button>
                {item.onDismiss && (
                  <button
                    type="button"
                    className="px-3 py-2.5 text-xs text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
                    onClick={item.onDismiss}
                  >
                    Dispensar
                  </button>
                )}
              </div>
              {open && <div className="px-4 pb-3 pl-10">{item.body}</div>}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
