'use client';

import { Suspense } from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { cn } from '@/lib/utils';
import DespesasPage from '@/app/dashboard/despesas/page';
import ReceitasPage from '@/app/dashboard/receitas/page';
import { EntriesPageSkeleton } from '@/components/layout/page-skeletons';

const TIPOS = [
  { value: 'despesas', label: 'Despesas' },
  { value: 'receitas', label: 'Receitas' },
] as const;

type Tipo = (typeof TIPOS)[number]['value'];

function LancamentosContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const tipo: Tipo = searchParams.get('tipo') === 'receitas' ? 'receitas' : 'despesas';

  const select = (next: Tipo) => {
    if (next === tipo) return;
    const params = new URLSearchParams(searchParams.toString());
    params.set('tipo', next);
    params.delete('tab');
    router.replace(`${pathname}?${params.toString()}`, { scroll: false });
  };

  return (
    <div className="space-y-4">
      <div
        role="tablist"
        aria-label="Tipo de lançamento"
        className="grid grid-cols-2 gap-1 rounded-xl bg-slate-100 p-1 dark:border dark:border-white/[0.08] dark:bg-white/[0.05]"
      >
        {TIPOS.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={tipo === item.value}
            onClick={() => select(item.value)}
            className={cn(
              'min-h-11 cursor-pointer rounded-lg px-3 text-sm font-semibold transition-colors',
              tipo === item.value
                ? 'bg-white text-brand-800 shadow-sm dark:bg-brand-500/15 dark:text-brand-300'
                : 'text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200',
            )}
          >
            {item.label}
          </button>
        ))}
      </div>
      {tipo === 'receitas' ? <ReceitasPage /> : <DespesasPage />}
    </div>
  );
}

export default function LancamentosPage() {
  return (
    <Suspense fallback={<EntriesPageSkeleton withTabs />}>
      <LancamentosContent />
    </Suspense>
  );
}
