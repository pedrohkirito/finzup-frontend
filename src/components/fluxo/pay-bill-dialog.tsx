'use client';

import { useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import type { CashFlowMovement } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useBankAccounts } from '@/hooks/use-bank-accounts';
import { Dialog, DialogContent, DialogForm, DialogHeader, DialogTitle } from '@/components/ui/dialog';

const NO_ACCOUNT = 'none';

/** Conta já escolhida: a única conta dos itens que têm conta; senão, a única conta do usuário. */
function initialAccount(bill: CashFlowMovement, accountIds: string[]): string {
  const fromItems = new Set((bill.items ?? []).map((i) => i.bankAccountId).filter((id): id is string => !!id));
  if (fromItems.size === 1) {
    const [only] = fromItems;
    if (accountIds.includes(only)) return only;
  }
  return accountIds.length === 1 ? accountIds[0] : NO_ACCOUNT;
}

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
  const { data: accounts = [] } = useBankAccounts();
  const [pickedAccount, setPickedAccount] = useState<string | null>(null);
  const accountId = pickedAccount ?? initialAccount(bill, accounts.map((a) => a.id));
  const count = bill.items?.length ?? 0;
  const withoutAccount = (bill.items ?? []).filter((i) => !i.bankAccountId).length;

  return (
    <DialogForm
      onSubmit={async (event) => {
        event.preventDefault();
        if (!bill.creditCardId) return;
        setSaving(true);
        setError(null);
        try {
          await api.post(`/months/${monthId}/cash-flow/bills/${bill.creditCardId}/pay${queryString}`, {
            paidOn,
            ...(accountId !== NO_ACCOUNT && { bankAccountId: accountId }),
          });
          await queryClient.invalidateQueries({ queryKey: ['months'] });
          await queryClient.invalidateQueries({ queryKey: ['bank-accounts'] });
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
        Informe o dia e a conta de onde o pagamento saiu. Os itens aparecem como Fatura paga nessa data e o valor sai do saldo da conta,
        mesmo se o mês da compra já estiver fechado. Não lance o pagamento como despesa, senão ele conta duas vezes.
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
      <div className="space-y-2">
        <Label htmlFor="bill-paid-from">Conta que pagou</Label>
        <Select value={accountId} onValueChange={setPickedAccount}>
          <SelectTrigger id="bill-paid-from" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {accounts.map((a) => (
              <SelectItem key={a.id} value={a.id}>
                {a.name}
              </SelectItem>
            ))}
            <SelectItem value={NO_ACCOUNT}>Sem conta (não sai do saldo)</SelectItem>
          </SelectContent>
        </Select>
        <p className="text-xs text-slate-400">
          {withoutAccount === 0
            ? 'Todos os itens já têm conta: cada um sai da sua.'
            : accountId === NO_ACCOUNT
              ? `${withoutAccount} ${withoutAccount === 1 ? 'item fica' : 'itens ficam'} sem conta e o valor não sai do saldo.`
              : `Vale para ${withoutAccount === 1 ? 'o item' : `os ${withoutAccount} itens`} sem conta (em parcelas e assinaturas, fica no parcelamento ou na assinatura). Quem já tem conta continua com a sua.`}
        </p>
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
