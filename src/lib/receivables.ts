import { formatCurrencyPlain } from '@/lib/utils';
import type { ExpenseEntry, ReceivableItem, ReceivableStatus } from '@/types';

export const RECEIVABLE_TONE: Record<ReceivableStatus, { label: string; chip: string; text: string; bar: string; border: string }> = {
  open: {
    label: 'Em aberto',
    chip: 'bg-red-500/15 text-red-600 dark:text-red-400',
    text: 'text-red-600 dark:text-red-400',
    bar: 'bg-red-500',
    border: 'border-red-200 dark:border-red-500/30',
  },
  partial: {
    label: 'Parcial',
    chip: 'bg-amber-500/15 text-amber-600 dark:text-amber-400',
    text: 'text-amber-600 dark:text-amber-400',
    bar: 'bg-amber-500',
    border: 'border-amber-200 dark:border-amber-500/30',
  },
  received: {
    label: 'Recebido',
    chip: 'bg-brand-green-500/15 text-brand-green-700 dark:text-brand-green-400',
    text: 'text-brand-green-700 dark:text-brand-green-400',
    bar: 'bg-brand-green-500',
    border: 'border-brand-green-200 dark:border-brand-green-500/30',
  },
};

/** AAAA-MM-DD -> DD/MM/AAAA. Sem dia, usa MM/AAAA do mês da despesa. */
export function receivableDateLabel(item: Pick<ReceivableItem, 'date' | 'month' | 'year'>): string {
  if (item.date) {
    const [year, month, day] = item.date.split('-');
    return `${day}/${month}/${year}`;
  }
  return `${String(item.month).padStart(2, '0')}/${item.year}`;
}

/** Mensagem pronta para cobrar uma pessoa, somando o que está em aberto com ela. */
export function collectionMessage(personName: string, items: ReceivableItem[]): string {
  const open = items.filter((item) => item.open > 0.009);
  const first = personName.trim().split(/\s+/)[0] || personName;
  if (open.length === 0) return `Oi, ${first}! Não ficou nada em aberto com você.`;
  const total = open.reduce((sum, item) => sum + item.open, 0);
  if (open.length === 1) {
    const item = open[0];
    return `Oi, ${first}! Ficou ${formatCurrencyPlain(item.open)} referente a ${item.expenseName} de ${receivableDateLabel(item)}.`;
  }
  const lines = open.map((item) => `• ${item.expenseName} (${receivableDateLabel(item)}): ${formatCurrencyPlain(item.open)}`);
  return `Oi, ${first}! Ficou ${formatCurrencyPlain(total)} no total:\n${lines.join('\n')}`;
}

/** Valores do formulário de despesa a partir de uma despesa já salva (total pago + cobranças). */
export function receivableFormValues(expense: Pick<ExpenseEntry, 'amount' | 'totalPaid' | 'receivables'>) {
  return {
    amount: Number(expense.totalPaid ?? expense.amount),
    receivables: (expense.receivables ?? []).map((r) => ({ id: r.id, personName: r.personName, amount: r.amount })),
  };
}

export function expenseReceivableOpen(expense: Pick<ExpenseEntry, 'receivables'>): number {
  return (expense.receivables ?? []).reduce((sum, r) => sum + Math.max(0, r.amount - r.received), 0);
}
