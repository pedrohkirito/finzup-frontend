type InstallmentEntryProgress = {
  financialMonthId: string;
  installmentNumber: number;
  paidAt?: string | null;
};

type InstallmentPlanProgress = {
  totalInstallments: number;
  installmentsPaid: number;
  anticipatedInstallments?: number;
  installmentEntries?: InstallmentEntryProgress[];
};

export function remainingInstallments(plan: InstallmentPlanProgress) {
  const total = Number(plan.totalInstallments) || 0;
  const paid = Math.min(Math.max(Number(plan.installmentsPaid) || 0, 0), total);
  const anticipated = Math.max(Number(plan.anticipatedInstallments) || 0, 0);
  return Math.max(0, total - paid - anticipated);
}

export function getInstallmentProgress(plan: InstallmentPlanProgress, monthId?: string | null) {
  const total = Number(plan.totalInstallments) || 0;
  const recordedPaid = Math.min(Math.max(Number(plan.installmentsPaid) || 0, 0), total);
  const anticipated = Math.max(Number(plan.anticipatedInstallments) || 0, 0);
  const monthEntry = monthId
    ? plan.installmentEntries?.find((entry) => entry.financialMonthId === monthId)
    : undefined;

  // installmentsPaid só avança no fechamento do mês. A parcela do mês, quando marcada como paga, entra na barra antes disso.
  // Parcelas antecipadas no fim do plano também entram na barra, sem adiantar o número da parcela corrente.
  const paidAheadEntries = (plan.installmentEntries ?? []).filter(
    (entry) => entry.paidAt && entry.installmentNumber > recordedPaid,
  );
  const paid = Math.min(total, recordedPaid + anticipated + paidAheadEntries.length);
  const settled = total > 0 && paid >= total;
  // Próxima parcela a pagar: a seguinte à última paga, contando a do mês já marcada antes do fechamento.
  const lastPaidNumber = Math.max(recordedPaid, ...paidAheadEntries.map((entry) => entry.installmentNumber));
  const currentNumber = monthEntry
    ? monthEntry.installmentNumber
    : !settled && lastPaidNumber < total
      ? lastPaidNumber + 1
      : undefined;

  return { total, paid, currentNumber, settled };
}

/** Quitado: todas as parcelas pagas ou antecipadas, mesmo antes do fechamento do mês atualizar installmentsPaid. */
export function isInstallmentPlanSettled(plan: InstallmentPlanProgress) {
  return getInstallmentProgress(plan).settled;
}

/**
 * Divide os parcelamentos para o mês selecionado.
 * Fica na lista principal quem tem parcela registrada no mês (meses passados mostram as parcelas que tiveram)
 * ou ainda tem parcela a pagar. O resto vai para "Quitados".
 */
export function splitInstallmentPlansForMonth<T extends InstallmentPlanProgress>(plans: T[], monthId?: string | null) {
  const current: T[] = [];
  const settled: T[] = [];
  for (const plan of plans) {
    const hasMonthEntry = !!monthId && !!plan.installmentEntries?.some((entry) => entry.financialMonthId === monthId);
    if (hasMonthEntry || !isInstallmentPlanSettled(plan)) current.push(plan);
    else settled.push(plan);
  }
  return { current, settled };
}

/** Coloca a nova ordem de um grupo nas posições que esse grupo ocupa na lista completa. */
export function mergeReorderedSubset<T extends { id: string }>(all: T[], reordered: T[]) {
  const ids = new Set(reordered.map((item) => item.id));
  let next = 0;
  return all.map((item) => (ids.has(item.id) ? reordered[next++] ?? item : item));
}

export function installmentProgressLabel(plan: InstallmentPlanProgress, monthId?: string | null) {
  const { total, currentNumber, paid, settled } = getInstallmentProgress(plan, monthId);
  if (settled && currentNumber === undefined) return 'Quitado';
  const label = currentNumber && total > 0 ? `${currentNumber} de ${total}` : `${paid} de ${total}`;
  return `Parcela ${label}`;
}

export function InstallmentProgress({
  plan,
  monthId,
}: {
  plan: InstallmentPlanProgress;
  monthId?: string | null;
}) {
  return <span>{installmentProgressLabel(plan, monthId)}</span>;
}
