import { Car, Gift, GraduationCap, Heart, Home, PiggyBank, Plane, ShieldCheck, ShoppingBag, Star, type LucideIcon } from 'lucide-react';
import type { PocketMovementKind } from '@/types';

export const POCKET_ICONS: Record<string, { label: string; icon: LucideIcon }> = {
  piggy: { label: 'Cofrinho', icon: PiggyBank },
  plane: { label: 'Viagem', icon: Plane },
  gift: { label: 'Presentes', icon: Gift },
  car: { label: 'Carro', icon: Car },
  home: { label: 'Casa', icon: Home },
  heart: { label: 'Família', icon: Heart },
  graduation: { label: 'Estudos', icon: GraduationCap },
  shield: { label: 'Reserva', icon: ShieldCheck },
  shopping: { label: 'Compras', icon: ShoppingBag },
  star: { label: 'Sonho', icon: Star },
};

export const POCKET_COLORS = ['#10b981', '#0ea5e9', '#8b5cf6', '#ec4899', '#f59e0b', '#ef4444', '#14b8a6', '#64748b'] as const;
export const DEFAULT_POCKET_COLOR = POCKET_COLORS[0];

export const MOVEMENT_LABEL: Record<PocketMovementKind, string> = {
  deposit: 'Guardou',
  withdraw: 'Retirou',
  spend: 'Gasto',
};

/** AAAA-MM-DD -> DD/MM/AAAA */
export function brDateLabel(ymd: string): string {
  const [year, month, day] = ymd.split('-');
  return `${day}/${month}/${year}`;
}

/** AAAA-MM-DD -> "mês/ano" curto, para a data da meta. */
export function goalDateLabel(ymd: string): string {
  const [year, month] = ymd.split('-');
  return `${month}/${year}`;
}
