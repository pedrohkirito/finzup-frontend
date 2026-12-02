import { z } from 'zod';
import type { PaymentMethod } from '@/types';

export const paymentMethodSchema = z.object({
  name: z.string().min(1, 'Informe um nome'),
  type: z.enum(['cash', 'debit', 'credit', 'pix', 'transfer', 'other']),
  /** Vencimento da fatura (só cartão de crédito). Opcional. */
  dueDay: z.number().int().min(1).max(31).nullable().optional(),
  /** Fechamento da fatura (só cartão de crédito). Opcional. */
  closingDay: z.number().int().min(1).max(31).nullable().optional(),
  /** Como as compras do cartão entram no fluxo de caixa (só crédito). */
  cashFlowMode: z.enum(['purchase_month', 'bill_month']).optional(),
});

export const cashFlowModeLabels = {
  purchase_month: 'Mês da compra',
  bill_month: 'Mês da fatura',
} as const;

export const cashFlowModeHelp = {
  purchase_month: 'A fatura entra no mês em que a compra foi feita (depois do fechamento, no mês seguinte), no dia do vencimento.',
  bill_month: 'A fatura entra no mês em que vence de verdade. Se vence antes do fechamento (fecha dia 25, vence dia 5), cai no mês seguinte.',
} as const;

export type PaymentMethodFormValues = z.infer<typeof paymentMethodSchema>;

export const paymentMethodTypeLabels: Record<PaymentMethod['type'], string> = {
  cash: 'Dinheiro',
  debit: 'Débito',
  credit: 'Crédito',
  pix: 'PIX',
  transfer: 'Transferência',
  other: 'Outro',
};

// Estilos por tipo — bg do ícone + cor do ícone + cor do dot
export const paymentMethodTypeStyles: Record<
  PaymentMethod['type'],
  { iconBg: string; iconText: string; dot: string }
> = {
  credit:   { iconBg: 'bg-violet-100 dark:bg-violet-950/60',                           iconText: 'text-violet-600 dark:text-violet-400',                           dot: 'bg-violet-500' },
  pix:      { iconBg: 'bg-brand-green-100 dark:bg-brand-green-950/60',                 iconText: 'text-brand-green-600 dark:text-brand-green-400',                 dot: 'bg-brand-green-500' },
  cash:     { iconBg: 'bg-brand-green-100 dark:bg-brand-green-950/60',                 iconText: 'text-brand-green-600 dark:text-brand-green-400',                 dot: 'bg-brand-green-500' },
  debit:    { iconBg: 'bg-brand-100 dark:bg-brand-950/60',                             iconText: 'text-brand-600 dark:text-brand-400',                             dot: 'bg-brand-500' },
  transfer: { iconBg: 'bg-brand-100 dark:bg-brand-950/60',                             iconText: 'text-brand-600 dark:text-brand-400',                             dot: 'bg-brand-500' },
  other:    { iconBg: 'bg-brand-100 dark:bg-brand-950/60',                             iconText: 'text-brand-600 dark:text-brand-400',                             dot: 'bg-brand-500' },
};
