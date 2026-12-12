/**
 * Regras da fatura do cartão e do parcelamento pela data da compra, iguais às do backend
 * (`cardBills.rules.ts` e `scheduleFromPurchase`). Servem para a prévia do formulário; quem grava é o backend.
 */
import type { PaymentMethod } from '@/types';
import { monthIndex } from './year-month';

export type YM = { year: number; month: number };
type BillCard = Pick<PaymentMethod, 'closingDay' | 'dueDay'>;

const MONTHS_SHORT = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

export function addMonths(ym: YM, n: number): YM {
  const i = monthIndex(ym.year, ym.month) + n;
  return { year: Math.floor(i / 12), month: (i % 12) + 1 };
}

/** "mar/2026". */
export function monthShortLabel(ym: YM): string {
  return `${MONTHS_SHORT[ym.month - 1]}/${ym.year}`;
}

/** "05/03" a partir de AAAA-MM-DD. */
export function dayMonthLabel(iso: string | null | undefined): string | null {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  return `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
}

/** Mês do fechamento da fatura em que entra uma compra do mês `entry` no dia `day`. */
export function billCycleOf(entry: YM, day: number | null, card: BillCard): YM {
  if (card.closingDay == null || day == null) return entry;
  return day > card.closingDay ? addMonths(entry, 1) : entry;
}

/** Mês do vencimento da fatura que fecha em `cycle`. */
export function dueMonthOf(cycle: YM, card: BillCard): YM {
  const dueNext = card.closingDay != null && card.dueDay != null && card.dueDay <= card.closingDay;
  return dueNext ? addMonths(cycle, 1) : cycle;
}

export function parseIsoDate(iso: string | null | undefined): (YM & { day: number }) | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso ?? '');
  if (!m) return null;
  const [year, month, day] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const d = new Date(Date.UTC(year, month - 1, day));
  if (d.getUTCFullYear() !== year || d.getUTCMonth() + 1 !== month || d.getUTCDate() !== day) return null;
  return { year, month, day };
}

export type PurchasePreview =
  | { ok: true; currentNumber: number; firstBillDueMonth: YM; lastBillDueMonth: YM }
  | { ok: false; message: string };

/** Parcela do mês da tela e meses de vencimento da 1ª e da última fatura, a partir da data da compra. */
export function purchasePreview(input: {
  purchaseDate: string | null | undefined;
  totalInstallments: number;
  screenMonth: YM;
  card?: BillCard | null;
}): PurchasePreview | null {
  const p = parseIsoDate(input.purchaseDate);
  const total = Number(input.totalInstallments);
  if (!p || !Number.isInteger(total) || total < 1) return null;
  const current = monthIndex(input.screenMonth.year, input.screenMonth.month) - monthIndex(p.year, p.month) + 1;
  if (current < 1) return { ok: false, message: 'A compra é depois deste mês: cadastre o parcelamento no mês da compra.' };
  if (current > total) return { ok: false, message: 'Esse parcelamento já terminou antes deste mês.' };
  const card = input.card ?? {};
  const dueOf = (n: number) => dueMonthOf(billCycleOf(addMonths(p, n - 1), p.day, card), card);
  return { ok: true, currentNumber: current, firstBillDueMonth: dueOf(1), lastBillDueMonth: dueOf(total) };
}

/** Data da compra padrão do formulário: hoje, se hoje é no mês da tela; senão o dia 1 do mês da tela. */
export function defaultPurchaseDate(screenMonth: YM, today: YM & { day: number }): string {
  const sameMonth = today.year === screenMonth.year && today.month === screenMonth.month;
  const day = sameMonth ? today.day : 1;
  return `${screenMonth.year}-${String(screenMonth.month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}
