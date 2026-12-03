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
  const paidAhead = (plan.installmentEntries ?? []).filter(
    (entry) => entry.paidAt && entry.installmentNumber > recordedPaid,
  ).length;
  const paid = Math.min(total, recordedPaid + anticipated + paidAhead);
  const currentNumber = monthEntry
    ? monthEntry.installmentNumber
    : recordedPaid < total
      ? recordedPaid + 1
      : undefined;

  return { total, paid, currentNumber };
}

export function installmentProgressLabel(plan: InstallmentPlanProgress, monthId?: string | null) {
  const { total, currentNumber, paid } = getInstallmentProgress(plan, monthId);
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
