'use client';

import { useRouter } from 'next/navigation';
import { ListChecks } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { useOnboardingActions } from '@/hooks/use-onboarding';

/** Reabre o checklist de primeiros passos no painel. */
export function OnboardingResetCard() {
  const router = useRouter();
  const { reset } = useOnboardingActions();

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2.5 text-base">
          <div className="icon-chip bg-brand-green-50 text-brand-green-600 dark:bg-brand-green-500/15 dark:text-brand-green-400">
            <ListChecks className="h-4 w-4" aria-hidden />
          </div>
          Primeiros passos
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Quer rever o passo a passo básico da Finzup? O guia volta para o painel inicial.
          </p>
          <Button
            variant="outline"
            size="sm"
            className="shrink-0"
            disabled={reset.isPending}
            onClick={() => reset.mutate(undefined, { onSuccess: () => router.push('/dashboard') })}
          >
            Refazer primeiros passos
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
