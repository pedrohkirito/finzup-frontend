'use client';

import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { useMonths, useMonthStore } from '@/hooks/use-month';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { formatCurrency } from '@/lib/utils';
import type { FinancialMonth } from '@/types';
import { RevertMonthOpeningButton } from '@/components/dashboard/revert-month-opening';

interface ClosePreview {
  incomesToCarry: { id: string; name: string; amount: string | number }[];
  donationsToCarry: { id: string; name: string; amount: string | number }[];
  fixedExpensesToCreate: { id: string; name: string; defaultAmount: string | number }[];
  installmentsToAdvance: { id: string; name: string; installmentAmount: string | number }[];
  subscriptionsToCarry: { id: string; name: string; amount: string | number }[];
  financingsToAdvance: { id: string; name: string; installmentAmount: string | number }[];
  investmentGoalToCarry: { targetAmount: string | number } | null;
  /** Aportes recorrentes (opcional para compatibilidade com APIs antigas). */
  investmentsToCarry?: { id: string; name: string; amount: string | number; day?: number | null }[];
  /** Transferências recorrentes (pró-labore etc.). */
  transfersToCarry?: { id: string; name: string; amount: string | number; day?: number | null }[];
  settlement?: {
    targetDebtName: string | null;
    attackPlanned: number;
    attackPaid: number;
    freeToSpend: number;
    eatenBy: { categoryName: string; amount: number }[];
    locked: boolean;
  } | null;
  /** O mês seguinte já foi planejado: fechar não copia nada para ele. */
  nextMonthPlanned?: boolean;
}

export function CloseMonthBanner({
  month,
  open: openProp,
  onOpenChange,
  hideTrigger = false,
}: {
  month: FinancialMonth;
  /** Controle externo (menu "⋯" no celular). Sem isso, o botão abre o diálogo sozinho. */
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}) {
  const [openState, setOpenState] = useState(false);
  const open = openProp ?? openState;
  const setOpen = (next: boolean) => (onOpenChange ? onOpenChange(next) : setOpenState(next));
  const [loading, setLoading] = useState(false);
  const queryClient = useQueryClient();

  const { data: preview } = useQuery({
    queryKey: ['months', month.id, 'close-preview'],
    queryFn: () => api.get<ClosePreview>(`/months/${month.id}/close-preview`),
    enabled: open && month.status === 'open',
  });

  const [locking, setLocking] = useState(false);
  const [locked, setLocked] = useState(false);

  const handleLock = async () => {
    setLocking(true);
    try {
      await api.post(`/baby-steps/settlement/lock`, { monthId: month.id });
      setLocked(true);
      await queryClient.invalidateQueries({ queryKey: ['settlement'] });
    } finally {
      setLocking(false);
    }
  };

  const handleClose = async () => {
    setLoading(true);
    try {
      await api.post(`/months/${month.id}/close`);
      await queryClient.invalidateQueries();
      setOpen(false);
    } finally {
      setLoading(false);
    }
  };

  const handleReopen = async () => {
    setLoading(true);
    try {
      await api.post(`/months/${month.id}/reopen`);
      await queryClient.invalidateQueries();
      setOpen(false);
    } finally {
      setLoading(false);
    }
  };

  if (month.status === 'closed') {
    return (
      <Dialog open={open} onOpenChange={setOpen}>
        {!hideTrigger && (
          <DialogTrigger asChild>
            <Button variant="outline" size="sm" className="h-11 px-2.5 md:h-8">
              Reabrir
            </Button>
          </DialogTrigger>
        )}
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Reabrir mês</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-500">
            O mês voltará a ficar editável. Alterações feitas no fechamento — como parcelas avançadas e
            lançamentos criados no próximo mês — não serão desfeitas automaticamente.
          </p>
          <Button onClick={handleReopen} disabled={loading} className="w-full sm:w-auto">
            {loading ? 'Reabrindo...' : 'Confirmar reabertura'}
          </Button>
        </DialogContent>
      </Dialog>
    );
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {!hideTrigger && (
        <DialogTrigger asChild>
          <Button variant="outline" size="sm" className="h-11 px-2.5 md:h-8">
            Fechar mês
          </Button>
        </DialogTrigger>
      )}
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirmar fechamento do mês</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-500">
            Receitas, doações, despesas recorrentes, aportes recorrentes e a meta de investimentos serão copiados para o próximo mês.
          </p>
          {preview?.settlement && (
            <div className="space-y-2 rounded-xl border border-slate-200 p-3 text-sm dark:border-white/10">
              <p className="font-medium">Ataque de {preview.settlement.targetDebtName ?? 'a menor dívida'}</p>
              <p className="text-slate-500">
                Separado {formatCurrency(preview.settlement.attackPlanned)} · foi além do mínimo {formatCurrency(preview.settlement.attackPaid)} · livre para gastar {formatCurrency(preview.settlement.freeToSpend)}
              </p>
              {preview.settlement.eatenBy.length > 0 && (
                <div className="text-slate-500">
                  <p>O que comeu o ataque:</p>
                  {preview.settlement.eatenBy.map((row) => (
                    <p key={row.categoryName}>{row.categoryName} — {formatCurrency(row.amount)}</p>
                  ))}
                </div>
              )}
              <Button type="button" variant="outline" size="sm" onClick={handleLock} disabled={locking || locked}>
                {locked ? 'Separação travada no mês seguinte' : locking ? 'Travando...' : 'Travar esta separação no mês seguinte'}
              </Button>
            </div>
          )}
          {preview?.nextMonthPlanned && (
            <p className="rounded-md bg-slate-100 p-3 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              O mês seguinte já está planejado. Fechar só marca este mês como conferido: nada é copiado para o
              próximo, e o que você ajustou ou apagou lá continua como está.
            </p>
          )}
          {preview && !preview.nextMonthPlanned && (
            <ScrollArea className="max-h-64">
              <div className="space-y-3 text-sm">
              {preview.incomesToCarry.length > 0 && (
                <div>
                  <p className="font-medium">Receitas a repetir:</p>
                  {preview.incomesToCarry.map((i) => (
                    <p key={i.id} className="text-slate-500">{i.name} — {formatCurrency(Number(i.amount))}</p>
                  ))}
                </div>
              )}
              {preview.donationsToCarry.length > 0 && (
                <div>
                  <p className="font-medium">Doações a repetir:</p>
                  {preview.donationsToCarry.map((d) => (
                    <p key={d.id} className="text-slate-500">{d.name} — {formatCurrency(Number(d.amount))}</p>
                  ))}
                </div>
              )}
              {preview.fixedExpensesToCreate.length > 0 && (
                <div>
                  <p className="font-medium">Despesas fixas:</p>
                  {preview.fixedExpensesToCreate.map((e) => (
                    <p key={e.id} className="text-slate-500">{e.name} — {formatCurrency(Number(e.defaultAmount))}</p>
                  ))}
                </div>
              )}
              {preview.investmentsToCarry && preview.investmentsToCarry.length > 0 && (
                <div>
                  <p className="font-medium">Aportes recorrentes:</p>
                  {preview.investmentsToCarry.map((i) => (
                    <p key={i.id} className="text-slate-500">{i.name} — {formatCurrency(Number(i.amount))}</p>
                  ))}
                </div>
              )}
              {preview.transfersToCarry && preview.transfersToCarry.length > 0 && (
                <div>
                  <p className="font-medium">Transferências recorrentes:</p>
                  {preview.transfersToCarry.map((t) => (
                    <p key={t.id} className="text-slate-500">{t.name} — {formatCurrency(Number(t.amount))}</p>
                  ))}
                </div>
              )}
              {preview.investmentGoalToCarry && (
                <div>
                  <p className="font-medium">Meta de investimentos:</p>
                  <p className="text-slate-500">
                    {formatCurrency(Number(preview.investmentGoalToCarry.targetAmount))}
                  </p>
                </div>
              )}
              </div>
            </ScrollArea>
          )}
          <Button onClick={handleClose} disabled={loading} className="w-full sm:w-auto">
            {loading ? 'Fechando...' : 'Confirmar fechamento'}
          </Button>
        </DialogContent>
    </Dialog>
  );
}

export function CloseMonthControl() {
  const { data: months } = useMonths();
  const { selectedMonthId } = useMonthStore();
  const month = months?.find((item) => item.id === selectedMonthId);
  if (!month || !months) return null;
  return (
    <>
      <RevertMonthOpeningButton month={month} months={months} />
      <CloseMonthBanner month={month} />
    </>
  );
}
