'use client';

import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { cn } from '@/lib/utils';
import { cashFlowModeLabels } from '@/lib/payment-method-types';

const DAYS = Array.from({ length: 31 }, (_, i) => i + 1);

/** Dia de vencimento ou de fechamento da fatura do cartão (opcional). Usado no fluxo de caixa. */
export function DueDaySelect({
  value,
  onChange,
  className,
  compact = false,
  kind = 'due',
}: {
  value: number | null | undefined;
  onChange: (value: number | null) => void;
  className?: string;
  compact?: boolean;
  kind?: 'due' | 'closing';
}) {
  const closing = kind === 'closing';
  return (
    <Select value={value ? String(value) : 'none'} onValueChange={(v) => onChange(v === 'none' ? null : Number(v))}>
      <SelectTrigger aria-label={closing ? 'Fechamento da fatura' : 'Vencimento da fatura'} className={cn(compact && 'h-8 w-auto gap-1 px-2 text-xs', className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent className="max-h-72">
        <SelectItem value="none">{compact ? (closing ? 'Sem fechamento' : 'Sem vencimento') : 'Não informar'}</SelectItem>
        {DAYS.map((d) => (
          <SelectItem key={d} value={String(d)}>
            {compact ? (closing ? `Fecha dia ${d}` : `Vence dia ${d}`) : `Dia ${d}`}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

/** Como as compras do cartão entram no fluxo de caixa: mês da compra ou mês da fatura. */
export function CashFlowModeSelect({
  value,
  onChange,
  className,
  compact = false,
}: {
  value: 'purchase_month' | 'bill_month' | undefined;
  onChange: (value: 'purchase_month' | 'bill_month') => void;
  className?: string;
  compact?: boolean;
}) {
  return (
    <Select value={value ?? 'purchase_month'} onValueChange={(v) => onChange(v as 'purchase_month' | 'bill_month')}>
      <SelectTrigger aria-label="Mês em que a fatura entra no fluxo de caixa" className={cn(compact && 'h-8 w-auto gap-1 px-2 text-xs', className)}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="purchase_month">{compact ? 'Fluxo: mês da compra' : cashFlowModeLabels.purchase_month}</SelectItem>
        <SelectItem value="bill_month">{compact ? 'Fluxo: mês da fatura' : cashFlowModeLabels.bill_month}</SelectItem>
      </SelectContent>
    </Select>
  );
}
