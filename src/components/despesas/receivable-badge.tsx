import { RECEIVABLE_TONE } from '@/lib/receivables';
import { cn, formatCurrency } from '@/lib/utils';
import type { ExpenseEntry } from '@/types';

/** Chip "A receber R$ X" numa despesa com cobranças (a parte do usuário é o valor da linha). */
export function ReceivableBadge({ expense }: { expense: Pick<ExpenseEntry, 'receivables'> }) {
  const rows = expense.receivables ?? [];
  if (rows.length === 0) return null;
  const open = rows.reduce((sum, r) => sum + Math.max(0, r.amount - r.received), 0);
  const charged = rows.reduce((sum, r) => sum + r.amount, 0);
  const status = open <= 0.009 ? 'received' : open < charged - 0.009 ? 'partial' : 'open';
  const names = rows.map((r) => r.personName).join(', ');
  return (
    <span className={cn('inline-flex max-w-[14rem] items-center truncate rounded-full px-2 py-0.5 text-[11px] font-semibold', RECEIVABLE_TONE[status].chip)}>
      {open > 0.009 ? `A receber ${formatCurrency(open)}` : 'Recebido'} · {names}
    </span>
  );
}
