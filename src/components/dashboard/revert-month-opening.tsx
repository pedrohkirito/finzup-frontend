'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useMonthStore } from '@/hooks/use-month';
import type { FinancialMonth, RevertOpeningPreview, RevertOpeningResult } from '@/types';
import { DialogBodySkeleton } from '@/components/layout/page-skeletons';

function isLatestMonth(months: FinancialMonth[], month: FinancialMonth) {
  return !months.some((item) => item.year > month.year || (item.year === month.year && item.month > month.month));
}

function automaticSummary(counts: NonNullable<RevertOpeningPreview['automaticCounts']>): string[] {
  const lines: string[] = [];
  if (counts.incomes) lines.push(`${counts.incomes} receita${counts.incomes === 1 ? '' : 's'} recorrente${counts.incomes === 1 ? '' : 's'}`);
  if (counts.donations) lines.push(`${counts.donations} doação${counts.donations === 1 ? '' : 'ões'}`);
  if (counts.fixedExpenses) lines.push(`${counts.fixedExpenses} despesa${counts.fixedExpenses === 1 ? '' : 's'} fixa${counts.fixedExpenses === 1 ? '' : 's'}`);
  if (counts.investments) lines.push(`${counts.investments} aporte${counts.investments === 1 ? '' : 's'} recorrente${counts.investments === 1 ? '' : 's'}`);
  if (counts.transfers) lines.push(`${counts.transfers} transferência${counts.transfers === 1 ? '' : 's'} recorrente${counts.transfers === 1 ? '' : 's'}`);
  if (counts.installments) lines.push(`${counts.installments} parcela${counts.installments === 1 ? '' : 's'}`);
  if (counts.subscriptions) lines.push(`${counts.subscriptions} assinatura${counts.subscriptions === 1 ? '' : 's'}`);
  if (counts.financings) lines.push(`${counts.financings} financiamento${counts.financings === 1 ? '' : 's'}`);
  if (counts.budgets) lines.push('orçamentos copiados');
  if (counts.investmentGoal) lines.push('meta de investimentos');
  if (counts.settlement) lines.push('separação do Método');
  return lines;
}

export function canRevertMonthOpening(month: FinancialMonth, months: FinancialMonth[]) {
  return month.status === 'open' && months.length > 1 && isLatestMonth(months, month);
}

export function RevertMonthOpeningButton({
  month,
  months,
  open: openProp,
  onOpenChange,
  hideTrigger = false,
}: {
  month: FinancialMonth;
  months: FinancialMonth[];
  /** Controle externo (menu "⋯" no celular). Sem isso, o botão abre o diálogo sozinho. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => (onOpenChange ? onOpenChange(next) : setOpenState(next));
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const { setSelectedMonthId } = useMonthStore();

  const { data: preview, isLoading: loadingPreview } = useQuery({
    queryKey: ['months', month.id, 'revert-opening-preview'],
    queryFn: () => api.get<RevertOpeningPreview>(`/months/${month.id}/revert-opening-preview`),
    enabled: open,
  });

  if (!canRevertMonthOpening(month, months)) return null;

  const handleRevert = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api.post<RevertOpeningResult>(`/months/${month.id}/revert-opening`, { confirm: true });
      setSelectedMonthId(result.previousMonth.id);
      await queryClient.invalidateQueries();
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível desfazer a abertura.');
    } finally {
      setLoading(false);
    }
  };

  const danger = Boolean(preview?.requiresConfirmation && preview.userCreated.length > 0);
  const label = preview?.month?.label;
  const previousLabel = preview?.previousMonth?.label;
  const autoLines = preview?.automaticCounts ? automaticSummary(preview.automaticCounts) : [];

  return (
    <Dialog open={open} onOpenChange={(next) => { setOpen(next); if (!next) setError(null); }}>
      {!hideTrigger && (
        <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="h-11 px-2.5 md:h-8 text-red-700 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300">
          <span className="sm:hidden">Desfazer</span>
          <span className="hidden sm:inline">Desfazer abertura</span>
        </Button>
      </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Desfazer abertura{label ? ` de ${label}` : ''}?</DialogTitle>
        </DialogHeader>
        {loadingPreview || !preview ? (
          <DialogBodySkeleton rows={2} />
        ) : !preview.canRevert ? (
          <p className="text-sm text-slate-500">{preview.message ?? 'Não é possível desfazer a abertura deste mês.'}</p>
        ) : (
          <div className="space-y-3 text-sm">
            <p className="text-slate-500">
              Isso apaga {label} e o que foi gerado automaticamente quando o mês foi aberto.
              Você volta para {previousLabel}.
              {preview.willReopenPrevious ? ` ${previousLabel} volta a ficar aberto e editável.` : ''}
            </p>
            {autoLines.length > 0 && (
              <p className="text-slate-500">
                Somem automaticamente: {autoLines.join(', ')}.
              </p>
            )}
            {danger && (
              <div className="space-y-2 rounded-xl border border-red-200 bg-red-50 p-3 dark:border-red-500/30 dark:bg-red-500/10">
                <p className="font-medium text-red-800 dark:text-red-200">
                  Atenção: este mês tem dados lançados ou alterados depois da abertura. Eles também serão apagados.
                </p>
                <ScrollArea className="max-h-48">
                  <ul className="space-y-1 text-red-700 dark:text-red-300">
                    {preview.userCreated.map((item) => (
                      <li key={`${item.kind}-${item.id}`}>
                        <span className="font-medium">{item.name}</span>
                        {item.reason ? ` — ${item.reason}` : ''}
                      </li>
                    ))}
                  </ul>
                </ScrollArea>
              </div>
            )}
          </div>
        )}
        {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        {preview?.canRevert && (
          <Button
            variant="destructive"
            onClick={handleRevert}
            disabled={loading || loadingPreview}
            className="w-full sm:w-auto"
          >
            {loading ? 'Desfazendo...' : danger ? 'Apagar mês e dados' : 'Desfazer abertura'}
          </Button>
        )}
      </DialogContent>
    </Dialog>
  );
}
