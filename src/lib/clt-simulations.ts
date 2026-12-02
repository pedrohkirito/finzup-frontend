import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';

/** Simulações CLT: o cálculo é sempre feito no backend (`/clt-simulations`). */
export type CltKind = 'salary' | 'vacation' | 'thirteenth' | 'plr';

export const CLT_KIND_LABEL: Record<CltKind, string> = {
  salary: 'Salário líquido',
  vacation: 'Férias',
  thirteenth: '13º salário',
  plr: 'PLR',
};

export type CltInputs = {
  kind: CltKind;
  year?: number;
  grossSalary?: number;
  extras?: number;
  extrasAverage?: number;
  dependents?: number;
  alimony?: number;
  otherDiscounts?: number;
  days?: number;
  soldDays?: number;
  advanceThirteenth?: boolean;
  monthsWorked?: number;
  admissionDate?: string | null;
  installments?: 1 | 2;
  amount?: number;
  previousPlrInYear?: number;
  previousTaxWithheld?: number;
};

export type CltLine = {
  key: string;
  label: string;
  type: 'earning' | 'deduction' | 'info';
  amount: number;
  base?: number;
  ratePercent?: number;
  note?: string;
};

export type CltParcel = { key: string; label: string; gross: number; deductions: number; net: number; note?: string };

export type CltResult = {
  kind: CltKind;
  year: number;
  lines: CltLine[];
  totalEarnings: number;
  totalDeductions: number;
  net: number;
  inss: { base: number; amount: number; effectiveRatePercent: number; cappedAtCeiling: boolean } | null;
  irrf: {
    taxableIncome: number;
    method: 'legal' | 'simplified';
    base: number;
    ratePercent: number;
    taxBeforeReduction: number;
    reduction: number;
    amount: number;
    effectiveRatePercent: number;
  } | null;
  parcels?: CltParcel[];
  vacationUse?: {
    advance: CltParcel;
    extra: CltParcel;
    thirteenthAdvance?: CltParcel;
  };
  notes: string[];
  sources: string[];
};

export type SavedCltSimulation = {
  id: string;
  kind: CltKind;
  name: string;
  year: number;
  inputs: CltInputs;
  result: CltResult;
  isDefault: boolean;
  net: number;
  totalEarnings: number;
  createdAt: string;
};

const KINDS: CltKind[] = ['salary', 'vacation', 'thirteenth', 'plr'];

const LIST_KEY = ['clt-simulations'] as const;

export function previewClt(inputs: CltInputs) {
  return api.post<{ inputs: CltInputs; result: CltResult }>('/clt-simulations/preview', { inputs });
}

export function useSavedCltSimulations() {
  return useQuery({
    queryKey: LIST_KEY,
    queryFn: () => api.get<SavedCltSimulation[]>('/clt-simulations'),
  });
}

export function useSaveCltSimulation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (body: { name: string; inputs: CltInputs; isDefault?: boolean }) => api.post<SavedCltSimulation>('/clt-simulations', body),
    onSuccess: () => qc.invalidateQueries({ queryKey: LIST_KEY }),
  });
}

export function useDeleteCltSimulation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete<{ id: string }>(`/clt-simulations/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: LIST_KEY }),
  });
}

export function useSetCltDefault() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, isDefault }: { id: string; isDefault: boolean }) =>
      api.patch<SavedCltSimulation>(`/clt-simulations/${id}/default`, { isDefault }),
    onSuccess: () => qc.invalidateQueries({ queryKey: LIST_KEY }),
  });
}

export const DEFAULT_CLT_INPUTS: Record<CltKind, CltInputs> = {
  salary: { kind: 'salary', grossSalary: 5000, extras: 0, dependents: 0, alimony: 0, otherDiscounts: 0 },
  vacation: { kind: 'vacation', grossSalary: 5000, extrasAverage: 0, days: 30, soldDays: 0, advanceThirteenth: false, dependents: 0, alimony: 0, otherDiscounts: 0 },
  thirteenth: { kind: 'thirteenth', grossSalary: 5000, extrasAverage: 0, monthsWorked: 12, installments: 2, dependents: 0, alimony: 0, otherDiscounts: 0 },
  plr: { kind: 'plr', amount: 10000, previousPlrInYear: 0, previousTaxWithheld: 0, alimony: 0, otherDiscounts: 0 },
};

/** Monta os rascunhos iniciais: padrão do tipo ou, em férias/13º, o salário do padrão de salário líquido. */
export function draftsFromDefaults(saved: SavedCltSimulation[]): {
  drafts: Record<CltKind, CltInputs>;
  salaryPrefill: Partial<Record<CltKind, number>>;
} {
  const drafts: Record<CltKind, CltInputs> = { ...DEFAULT_CLT_INPUTS };
  const salaryPrefill: Partial<Record<CltKind, number>> = {};
  const byKind = (k: CltKind) => saved.find((s) => s.kind === k && s.isDefault);
  for (const k of KINDS) {
    const def = byKind(k);
    if (def) drafts[k] = { ...DEFAULT_CLT_INPUTS[k], ...def.inputs, kind: k };
  }
  const salaryDefault = byKind('salary');
  const salaryAmount = salaryDefault?.inputs.grossSalary;
  if (salaryAmount && salaryAmount > 0) {
    for (const k of ['vacation', 'thirteenth'] as CltKind[]) {
      if (!byKind(k)) {
        drafts[k] = { ...drafts[k], grossSalary: salaryAmount };
        salaryPrefill[k] = salaryAmount;
      }
    }
  }
  return { drafts, salaryPrefill };
}
