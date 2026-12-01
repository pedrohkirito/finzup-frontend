/** Cores semânticas compartilhadas entre resumo, listas e fluxo. */
export type FinanceTone = 'income' | 'expense' | 'donation' | 'investment' | 'transfer' | 'credit';

export const financeTones: Record<
  FinanceTone,
  { amount: string; sign: string; accent: string }
> = {
  income: {
    amount: 'text-brand-green-700 dark:text-brand-green-400',
    sign: '+',
    accent: 'bg-brand-green-500',
  },
  expense: {
    amount: 'text-orange-600 dark:text-orange-400',
    sign: '−',
    accent: 'bg-orange-600',
  },
  donation: {
    amount: 'text-rose-700 dark:text-rose-300',
    sign: '−',
    accent: 'bg-rose-500',
  },
  investment: {
    amount: 'text-brand-green-700 dark:text-brand-green-400',
    sign: '+',
    accent: 'bg-brand-green-500',
  },
  transfer: {
    amount: 'text-sky-600 dark:text-sky-400',
    sign: '',
    accent: 'bg-sky-500',
  },
  credit: {
    amount: 'text-violet-600 dark:text-violet-400',
    sign: '−',
    accent: 'bg-violet-500',
  },
};

/** Cartão em aberto fica violeta; despesa paga ou à vista fica laranja. */
export function expenseAmountTone(isCredit: boolean, isPaid: boolean): FinanceTone {
  return isCredit && !isPaid ? 'credit' : 'expense';
}
