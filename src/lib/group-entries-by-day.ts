export type DayGroup<T> = {
  day: number | null;
  label: string;
  items: T[];
};

/** Agrupa pela ordem atual dentro do dia. Dias descem do maior para o 1; sem data fica no fim. */
export function groupEntriesByDay<T extends { day?: number | null }>(items: T[]): DayGroup<T>[] {
  const dated = new Map<number, T[]>();
  const undated: T[] = [];

  for (const item of items) {
    const day = item.day;
    if (day == null || day < 1 || day > 31) {
      undated.push(item);
      continue;
    }
    const list = dated.get(day);
    if (list) list.push(item);
    else dated.set(day, [item]);
  }

  const groups: DayGroup<T>[] = [...dated.keys()]
    .sort((a, b) => b - a)
    .map((day) => ({
      day,
      label: `Dia ${day}`,
      items: dated.get(day)!,
    }));

  if (undated.length) {
    groups.push({ day: null, label: 'Sem data', items: undated });
  }

  return groups;
}
