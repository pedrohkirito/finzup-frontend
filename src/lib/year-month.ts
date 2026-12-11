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
