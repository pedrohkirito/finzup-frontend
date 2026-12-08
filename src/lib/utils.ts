import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { areValuesHidden, HIDDEN_CURRENCY } from '@/lib/privacy';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const currencyFormat = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

/** Valor em R$ para exibir; vira "R$ ••••" com o modo ocultar valores ligado. */
export function formatCurrency(value: number): string {
  if (areValuesHidden()) return HIDDEN_CURRENCY;
  return currencyFormat.format(value);
}

/** Valor em R$ sempre visível: preço de plano, busca, texto para copiar/compartilhar. */
export function formatCurrencyPlain(value: number): string {
  return currencyFormat.format(value);
}

export function numberToCents(value: number): number {
  return Math.round((value || 0) * 100);
}

export function centsToNumber(cents: number): number {
  return cents / 100;
}

export function formatCurrencyInput(cents: number): string {
  if (!cents) return '';
  return new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(cents / 100);
}

export function formatMonth(year: number, month: number): string {
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
}

/** Título do mês com só a primeira letra maiúscula: "Dezembro de 2026". */
export function formatMonthTitle(year: number, month: number): string {
  const text = formatMonth(year, month);
  return text.charAt(0).toUpperCase() + text.slice(1);
}

/** Mês curto para telas estreitas: "dez/2026". */
export function formatMonthShort(year: number, month: number): string {
  const name = new Date(year, month - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '');
  return `${name}/${year}`;
}

export function isNavLinkActive(pathname: string, href: string): boolean {
  if (href === '/dashboard') {
    return pathname === '/dashboard';
  }
  return pathname === href || pathname.startsWith(`${href}/`);
}
