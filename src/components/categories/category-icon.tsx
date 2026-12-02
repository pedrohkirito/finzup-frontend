import { createElement } from 'react';
import { categoryIcon } from '@/lib/category-visuals';

/** Ícone da categoria pelo nome (moradia, alimentação, transporte…). */
export function CategoryIcon({ name, className }: { name: string; className?: string }) {
  return createElement(categoryIcon(name), { className, 'aria-hidden': true });
}
