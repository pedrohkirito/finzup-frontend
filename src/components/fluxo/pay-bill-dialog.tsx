'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { CashFlowMovement } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogForm, DialogHeader, DialogTitle } from '@/components/ui/dialog';

function todayInBrazil() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());
}

function PayBillForm({
  monthId,
  bill,
  queryString,
  onClose,
}: {
  monthId: string;
  bill: CashFlowMovement;
  queryString: string;
  onClose: () => void;
}) {
  const queryClient = useQueryClient();
  const [paidOn, setPaidOn] = useState(todayInBrazil);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const count = bill.items?.length ?? 0;

  return (
    <DialogForm
      onSubmit={async (event) => {
        event.preventDefault();
        if (!bill.creditCardId) return;
        setSaving(true);
        setError(null);
        try {
          await api.post(`/months/${monthId}/cash-flow/bills/${bill.creditCardId}/pay${queryString}`, { paidOn });
          await queryClient.invalidateQueries({ queryKey: ['months'] });
          onClose();
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Não foi possível marcar a fatura como paga.');
          setSaving(false);
        }
      }}
      footer={
        <Button type="submit" className="w-full min-h-11" disabled={saving}>
          {saving ? 'Salvando…' : 'Confirmar pagamento'}
        </Button>
      }
    >
      <p className="text-sm text-slate-600 dark:text-slate-300">
        {bill.name}: {formatCurrency(bill.amount)}
        {count > 0 ? ` · ${count} ${count === 1 ? 'item' : 'itens'}` : ''}
      </p>
      <p className="text-xs text-slate-400">
        Informe o dia em que o pagamento saiu da conta. Os itens aparecem como Fatura paga nessa data, só como informação (não entram no saldo), mesmo se o mês da compra já estiver fechado. O pagamento real continua sendo a despesa ou o extrato que você lançou.
      </p>
      <div className="space-y-2">
        <Label htmlFor="bill-paid-on">Data do pagamento</Label>
        <Input
          id="bill-paid-on"
          type="date"
          required
          max={todayInBrazil()}
          value={paidOn}
          onChange={(e) => setPaidOn(e.target.value)}
          className="text-base"
        />
      </div>
      {error && <p className="text-sm text-red-500">{error}</p>}
    </DialogForm>
  );
}

export function PayBillDialog({
  open,
  onOpenChange,
  monthId,
  bill,
  queryString = '',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  monthId: string;
  bill: CashFlowMovement | null;
  queryString?: string;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Marcar fatura como paga</DialogTitle>
        </DialogHeader>
        {bill && (
          <PayBillForm key={bill.id} monthId={monthId} bill={bill} queryString={queryString} onClose={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  );
}
