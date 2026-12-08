import { DEFAULT_POCKET_COLOR } from '@/lib/pockets';
import type { ExpenseEntry } from '@/types';

/** Chip "Caixinha X" numa despesa paga com a caixinha. */
export function PocketBadge({ expense }: { expense: Pick<ExpenseEntry, 'pocket'> }) {
  if (!expense.pocket) return null;
  const color = expense.pocket.color ?? DEFAULT_POCKET_COLOR;
  return (
    <span
      className="inline-flex max-w-[12rem] items-center truncate rounded-full px-2 py-0.5 text-[11px] font-semibold"
      style={{ backgroundColor: `${color}22`, color }}
    >
      Caixinha · {expense.pocket.name}
    </span>
  );
}
