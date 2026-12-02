'use client';

import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import type { UserBilling } from '@/types';

interface TrialBannerProps {
  billing: UserBilling;
}

export function TrialBanner({ billing }: TrialBannerProps) {
  const [reactivating, setReactivating] = useState(false);

  if (!billing.inTrial || billing.billingProvider !== 'stripe') {
    return null;
  }

  const days = billing.daysLeftInTrial;
  const dayLabel = days === 1 ? 'dia' : 'dias';
  const label = `Teste · ${days} ${dayLabel}`;

  if (billing.cancelAtPeriodEnd) {
    const handleReactivate = async () => {
      setReactivating(true);
      try {
        const { url } = await api.post<{ url: string }>('/billing/portal-session');
        window.location.href = url;
      } finally {
        setReactivating(false);
      }
    };

    return (
      <button
        type="button"
        onClick={handleReactivate}
        disabled={reactivating}
        title="Reative a assinatura para continuar depois do teste"
        className="h-11 shrink-0 rounded-full md:h-8 border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08]"
      >
        {reactivating ? 'Abrindo…' : `${label} · reativar`}
      </button>
    );
  }

  return (
    <Link
      href="/dashboard/configuracoes"
      title="Ao fim do teste, o plano é cobrado no cartão cadastrado. Gerencie a assinatura em Configurações."
      className="inline-flex h-11 shrink-0 md:h-8 items-center rounded-full border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-white/10 dark:bg-white/[0.04] dark:text-slate-200 dark:hover:bg-white/[0.08]"
    >
      {label}
    </Link>
  );
}
