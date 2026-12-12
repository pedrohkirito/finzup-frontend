'use client';

import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { monthShortLabel, purchasePreview, type YM } from '@/lib/card-bills';
import type { PaymentMethod } from '@/types';

/**
 * Data da compra do parcelamento, com a prévia: em que parcela o mês da tela está e em que fatura
 * caem a primeira e a última (pelo fechamento e pelo vencimento do cartão).
 */
export function PurchaseDateField({
  inputProps,
  value,
  totalInstallments,
  screenMonth,
  card,
  hint,
}: {
  inputProps: React.ComponentProps<typeof Input>;
  value: string | null | undefined;
  totalInstallments: number;
  screenMonth: YM | undefined;
  card?: PaymentMethod | null;
  /** Texto quando a data está vazia (ex.: parcelamento antigo sem dia). */
  hint?: string;
}) {
  const preview = screenMonth ? purchasePreview({ purchaseDate: value, totalInstallments, screenMonth, card }) : null;
  const total = Number(totalInstallments);
  const hasBillDays = card?.closingDay != null && card?.dueDay != null;

  return (
    <div className="space-y-2">
      <Label htmlFor="purchase-date">Data da compra</Label>
      <Input id="purchase-date" type="date" {...inputProps} />
      {!value && hint && <p className="text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
      {preview && !preview.ok && <p className="text-xs text-red-600 dark:text-red-400">{preview.message}</p>}
      {preview?.ok && (
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Parcela {preview.currentNumber} de {total} neste mês · 1ª na fatura de {monthShortLabel(preview.firstBillDueMonth)} · última
          em {monthShortLabel(preview.lastBillDueMonth)}
          {!hasBillDays && card ? '. Cadastre o fechamento e o vencimento do cartão para a fatura ficar exata.' : '.'}
        </p>
      )}
    </div>
  );
}
