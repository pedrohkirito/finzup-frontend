/** Índice do mês (ano × 12 + mês), para comparar meses. */
export function monthIndex(year: number, month: number): number {
  return year * 12 + (month - 1);
}

/** Ano e mês de uma data no horário de Brasília. */
export function yearMonthInBrazil(date: Date): { year: number; month: number } {
  const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo', year: 'numeric', month: '2-digit' })
    .formatToParts(date)
    .reduce<Record<string, string>>((acc, p) => ({ ...acc, [p.type]: p.value }), {});
  return { year: Number(parts.year), month: Number(parts.month) };
}

/** O item criado em `createdAt` já existia no mês informado? Sem data, considera que sim. */
export function existedInMonth(createdAt: string | undefined, year: number, month: number): boolean {
  if (!createdAt) return true;
  const created = yearMonthInBrazil(new Date(createdAt));
  return monthIndex(created.year, created.month) <= monthIndex(year, month);
}

/** Mês de hoje (horário de Brasília). */
export function todayYearMonth(): { year: number; month: number } {
  return yearMonthInBrazil(new Date());
}

/** Até quantos meses à frente dá para planejar (igual ao backend). */
export const MAX_PLANNED_MONTHS_AHEAD = 24;

/**
 * Mês que a tela abre por padrão: o de hoje; senão o aberto mais recente até hoje; senão o mais recente.
 * Meses futuros planejados também ficam abertos, então "o primeiro aberto" não serve.
 */
export function defaultMonth<T extends { year: number; month: number; status: string }>(months: T[]): T | undefined {
  const today = todayYearMonth();
  const t = monthIndex(today.year, today.month);
  const sorted = [...months].sort((a, b) => monthIndex(b.year, b.month) - monthIndex(a.year, a.month));
  return (
    sorted.find((m) => monthIndex(m.year, m.month) === t) ??
    sorted.find((m) => m.status === 'open' && monthIndex(m.year, m.month) <= t) ??
    sorted.find((m) => monthIndex(m.year, m.month) <= t) ??
    sorted[sorted.length - 1]
  );
}
