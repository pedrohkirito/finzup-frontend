'use client';

import { useState } from 'react';
import { MoreHorizontal, Lock, LockOpen, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { CloseMonthBanner } from '@/components/dashboard/close-month-banner';
import { RevertMonthOpeningButton, canRevertMonthOpening } from '@/components/dashboard/revert-month-opening';
import { useMonths, useMonthStore } from '@/hooks/use-month';

/**
 * Menu "⋯" do Resumo no celular: fechar/reabrir o mês e desfazer a abertura.
 * No desktop essas ações continuam no topo (CloseMonthControl).
 */
export function MonthActionsMenu({ className }: { className?: string }) {
  const { data: months } = useMonths();
  const { selectedMonthId } = useMonthStore();
  const [dialog, setDialog] = useState<'close' | 'revert' | null>(null);
  const month = months?.find((item) => item.id === selectedMonthId);
  if (!month || !months) return null;

  const canRevert = canRevertMonthOpening(month, months);

  return (
    <div className={className}>
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button variant="outline" size="icon" aria-label="Ações do mês" title="Ações do mês">
            <MoreHorizontal className="h-4 w-4" />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" onCloseAutoFocus={(event) => event.preventDefault()}>
          <DropdownMenuItem onSelect={() => setDialog('close')}>
            {month.status === 'open' ? (
              <>
                <Lock className="h-4 w-4" /> Fechar mês
              </>
            ) : (
              <>
                <LockOpen className="h-4 w-4" /> Reabrir mês
              </>
            )}
          </DropdownMenuItem>
          {canRevert && (
            <DropdownMenuItem
              className="text-red-700 dark:text-red-400"
              onSelect={() => setDialog('revert')}
            >
              <Undo2 className="h-4 w-4" /> Desfazer abertura
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <CloseMonthBanner
        month={month}
        hideTrigger
        open={dialog === 'close'}
        onOpenChange={(open) => setDialog(open ? 'close' : null)}
      />
      {canRevert && (
        <RevertMonthOpeningButton
          month={month}
          months={months}
          hideTrigger
          open={dialog === 'revert'}
          onOpenChange={(open) => setDialog(open ? 'revert' : null)}
        />
      )}
    </div>
  );
}
