/** Situação de uma conta com dia de vencimento no mês (ex.: imposto da empresa). */
export type DueState = 'none' | 'paid' | 'open' | 'soon' | 'overdue';

export const DUE_SOON_DAYS = 5;

export function dueStatus(input: {
  day?: number | null;
  year: number;
  month: number;
  paid: boolean;
  now?: Date;
}): { state: DueState; daysLeft: number | null } {
  if (input.paid) return { state: 'paid', daysLeft: null };
  if (!input.day) return { state: 'open', daysLeft: null };
  const now = input.now ?? new Date();
  // Dia 31 em mês curto vence no último dia do mês.
  const lastDay = new Date(input.year, input.month, 0).getDate();
  const due = new Date(input.year, input.month - 1, Math.min(input.day, lastDay));
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const daysLeft = Math.round((due.getTime() - today.getTime()) / 86_400_000);
  if (daysLeft < 0) return { state: 'overdue', daysLeft };
  if (daysLeft <= DUE_SOON_DAYS) return { state: 'soon', daysLeft };
  return { state: 'open', daysLeft };
}

export function dueLabel(state: DueState, daysLeft: number | null, day?: number | null): string {
  if (state === 'paid') return 'Paga';
  if (state === 'overdue' && daysLeft !== null) return daysLeft === -1 ? 'Venceu ontem' : `Venceu há ${-daysLeft} dias`;
  if (state === 'soon' && daysLeft !== null) return daysLeft === 0 ? 'Vence hoje' : daysLeft === 1 ? 'Vence amanhã' : `Vence em ${daysLeft} dias`;
  return day ? `Vence dia ${day}` : 'Em aberto';
}
