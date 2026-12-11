/**
 * Mês fechado que o usuário liberou para editar sem reabrir (depois do aviso).
 * Fica fora do React para o `api.ts` mandar o header X-Finzup-Edit-Closed-Month; o backend só aceita
 * edição em mês fechado quando o id bate com este.
 */
let unlockedClosedMonthId: string | null = null;

export function setUnlockedClosedMonth(id: string | null) {
  unlockedClosedMonthId = id;
}

export function editClosedMonthHeader(): Record<string, string> {
  return unlockedClosedMonthId ? { 'X-Finzup-Edit-Closed-Month': unlockedClosedMonthId } : {};
}
