import {
  Car,
  CreditCard,
  GraduationCap,
  HandHeart,
  Handshake,
  HeartPulse,
  Home,
  Landmark,
  Laptop,
  Megaphone,
  PawPrint,
  Popcorn,
  Repeat,
  Shirt,
  ShoppingCart,
  Tag,
  Truck,
  UtensilsCrossed,
  Users,
  type LucideIcon,
  PiggyBank,
} from 'lucide-react';
import type { MonthBudget } from '@/types';

/** Cores das categorias (hex porque também pintam o gráfico em SVG). */
export const CATEGORY_COLORS = [
  '#0ea5e9',
  '#22bd7b',
  '#f59e0b',
  '#8b5cf6',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#6366f1',
  '#84cc16',
  '#e11d48',
] as const;

export function categoryColor(index: number): string {
  return CATEGORY_COLORS[((index % CATEGORY_COLORS.length) + CATEGORY_COLORS.length) % CATEGORY_COLORS.length];
}

/** Cor estável da categoria, igual no Resumo e na página de categorias. */
export function categoryColorFromId(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  return CATEGORY_COLORS[hash % CATEGORY_COLORS.length];
}

function normalize(name: string) {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
}

const ICON_RULES: [RegExp, LucideIcon][] = [
  [/moradia|aluguel|casa|condominio|estrutura/, Home],
  [/aliment|mercado|supermercado|restaurante|comida/, UtensilsCrossed],
  [/transporte|carro|combustivel|uber|gasolina/, Car],
  [/saude|medic|farmacia/, HeartPulse],
  [/educa|escola|curso|faculdade/, GraduationCap],
  [/lazer|entreten|viagem|cinema/, Popcorn],
  [/vestu|roupa/, Shirt],
  [/doac|dizimo|oferta/, HandHeart],
  [/invest|aporte|reserva|poupanca|tesouro/, PiggyBank],
  [/assinatura|servico|streaming/, Repeat],
  [/\bpets?\b|animal/, PawPrint],
  [/fornecedor/, Truck],
  [/folha|encargo|funcionario/, Users],
  [/imposto|taxa/, Landmark],
  [/marketing|anuncio/, Megaphone],
  [/software|ferramenta/, Laptop],
  [/terceiro/, Handshake],
  [/tarifa|banco|cartao/, CreditCard],
  [/compra/, ShoppingCart],
  
];

export function categoryIcon(name: string): LucideIcon {
  const n = normalize(name);
  return ICON_RULES.find(([re]) => re.test(n))?.[1] ?? Tag;
}

export type BudgetStatus = 'none' | 'ok' | 'warn' | 'over';

/** Atenção a partir de 80% do limite; acima de 100% estourou. */
export const WARN_THRESHOLD = 80;

export function budgetPercent(spent: number, limit: number): number {
  return limit > 0 ? (spent / limit) * 100 : 0;
}

export function budgetStatus(spent: number, limit: number): BudgetStatus {
  if (!(limit > 0)) return 'none';
  if (spent > limit) return 'over';
  return budgetPercent(spent, limit) >= WARN_THRESHOLD ? 'warn' : 'ok';
}

export const STATUS_STYLE: Record<
  BudgetStatus,
  { label: string; from: string; to: string; chip: string; text: string }
> = {
  ok: {
    label: 'No limite',
    from: '#4fcf97',
    to: '#14b8a6',
    chip: 'bg-brand-green-500/15 text-brand-green-700 dark:text-brand-green-400',
    text: 'text-brand-green-700 dark:text-brand-green-400',
  },
  warn: {
    label: 'Atenção',
    from: '#fbbf24',
    to: '#f97316',
    chip: 'bg-amber-500/15 text-amber-700 dark:text-amber-400',
    text: 'text-amber-700 dark:text-amber-400',
  },
  over: {
    label: 'Estourou',
    from: '#fb7185',
    to: '#e11d48',
    chip: 'bg-red-500/15 text-red-600 dark:text-red-400',
    text: 'text-red-600 dark:text-red-400',
  },
  none: {
    label: 'Sem limite',
    from: '#94a3b8',
    to: '#94a3b8',
    chip: 'bg-slate-500/10 text-slate-600 dark:text-slate-400',
    text: 'text-slate-500 dark:text-slate-400',
  },
};

/** Mais relevantes primeiro: estourou (maior estouro), quase lá, dentro do limite (maior gasto), sem limite. */
export function sortByRelevance<T extends { id: string }>(
  items: T[],
  budgetOf: (item: T) => Pick<MonthBudget, 'spent' | 'limit'> | undefined,
  nameOf: (item: T) => string,
): T[] {
  const rank = (item: T) => {
    const b = budgetOf(item);
    const spent = b?.spent ?? 0;
    const limit = b?.limit ?? 0;
    const status = budgetStatus(spent, limit);
    if (status === 'over') return { group: 0, key: -(spent - limit) };
    if (status === 'warn') return { group: 1, key: -budgetPercent(spent, limit) };
    if (status === 'ok') return { group: 2, key: -spent };
    return { group: spent > 0 ? 3 : 4, key: -spent };
  };
  return [...items].sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    return ra.group - rb.group || ra.key - rb.key || nameOf(a).localeCompare(nameOf(b), 'pt-BR');
  });
}

export type DonutSlice = { id: string; name: string; value: number; pct: number; color: string };

/** Fatias do gráfico: as maiores categorias e o resto agrupado em "Outras". */
export function buildDonutSlices(
  rows: { id: string; name: string; value: number; color: string }[],
  max = 6,
): DonutSlice[] {
  const positive = rows.filter((r) => r.value > 0).sort((a, b) => b.value - a.value);
  const total = positive.reduce((sum, r) => sum + r.value, 0);
  if (total <= 0) return [];
  const head = positive.length > max ? positive.slice(0, max - 1) : positive;
  const rest = positive.length > max ? positive.slice(max - 1) : [];
  const slices = head.map((r) => ({ ...r, pct: (r.value / total) * 100 }));
  if (rest.length > 0) {
    const value = rest.reduce((sum, r) => sum + r.value, 0);
    slices.push({ id: 'others', name: 'Outras', value, pct: (value / total) * 100, color: '#94a3b8' });
  }
  return slices;
}

/**
 * Ordem das categorias na tela de categorias: primeiro as que têm posição salva (por posição),
 * depois as sem posição em ordem alfabética (pt-BR, sem diferenciar acento/caixa).
 */
export function sortCategories<T extends { name: string; position?: number | null }>(items: T[]): T[] {
  const byName = (a: T, b: T) => a.name.localeCompare(b.name, 'pt-BR', { sensitivity: 'base' });
  return [...items].sort((a, b) => {
    const pa = a.position ?? null;
    const pb = b.position ?? null;
    if (pa != null && pb != null) return pa - pb || byName(a, b);
    if (pa != null) return -1;
    if (pb != null) return 1;
    return byName(a, b);
  });
}
