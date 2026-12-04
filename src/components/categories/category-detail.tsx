'use client';

import Link from 'next/link';
import { ArrowLeft, Loader2 } from 'lucide-react';
import { CategoryDetailContent } from '@/components/categories/category-detail-dialog';
import { Button } from '@/components/ui/button';
import { useCategoryMonthDetail } from '@/hooks/use-categories';
import { useMonths, useMonthStore } from '@/hooks/use-month';
import { formatMonthTitle } from '@/lib/utils';

export function CategoryDetail({ categoryId }: { categoryId: string }) {
  const { selectedMonthId } = useMonthStore();
  const { data: months } = useMonths();
  const selectedMonth = months?.find((m) => m.id === selectedMonthId);
  const { data, isPending, isError, refetch } = useCategoryMonthDetail(selectedMonthId ?? undefined, categoryId);

  if (isPending || !selectedMonthId) {
    return (
      <div className="flex h-40 items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="space-y-3 py-10 text-center">
        <p className="text-sm text-slate-600 dark:text-slate-300">Não encontrei essa categoria neste mês.</p>
        <div className="flex justify-center gap-2">
          <Button variant="outline" onClick={() => void refetch()}>
            Tentar de novo
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/dashboard/categorias">Voltar</Link>
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <Link
          href="/dashboard/categorias"
          className="-ml-2 inline-flex min-h-11 items-center gap-1 px-2 text-sm font-medium text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
        >
          <ArrowLeft className="h-4 w-4" /> Categorias
        </Link>
        <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">{data.name}</h1>
        {selectedMonth && (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{formatMonthTitle(selectedMonth.year, selectedMonth.month)}</p>
        )}
      </div>

      <CategoryDetailContent data={data} categoryId={categoryId} monthId={selectedMonthId} />
    </div>
  );
}
