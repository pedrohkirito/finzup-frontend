'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type {
  CategorizationRule,
  StatementBatch,
  StatementBatchCommitResult,
  StatementBatchLine,
  StatementBatchListItem,
  StatementCommitResult,
  StatementImport,
  StatementImportListItem,
  StatementLine,
  StatementLineDecision,
  StatementLineKind,
  TransferKind,
} from '@/types';

export const IMPORTS_QUERY_KEY = ['statement-imports'] as const;
export const BATCHES_QUERY_KEY = ['statement-batches'] as const;
export const RULES_QUERY_KEY = ['categorization-rules'] as const;

/** Tudo que muda quando uma importação é confirmada ou desfeita. */
const ENTRY_KEYS = [
  ['months'],
  ['summary'],
  ['expenses'],
  ['incomes'],
  ['donations'],
  ['investments'],
  ['transfers'],
  ['cash-flow'],
  ['reports'],
  ['bank-accounts'],
  ['baby-steps'],
  ['owner-dashboard'],
  ['pro-labore'],
  ['settlement'],
];

export function useStatementImports() {
  return useQuery({ queryKey: IMPORTS_QUERY_KEY, queryFn: () => api.get<StatementImportListItem[]>('/statement-imports') });
}

export function useStatementImport(id: string | null) {
  return useQuery({
    queryKey: [...IMPORTS_QUERY_KEY, id],
    queryFn: () => api.get<StatementImport>(`/statement-imports/${id}`),
    enabled: !!id,
  });
}

/** Lê o arquivo como base64 (o backend detecta UTF-8 ou Latin-1). */
export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1] ?? '');
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export function useUploadStatement() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: { file: File; spaceId?: string | null; bankAccountId?: string | null }) =>
      api.post<StatementImport>('/statement-imports', {
        fileName: input.file.name,
        contentBase64: await fileToBase64(input.file),
        spaceId: input.spaceId ?? null,
        bankAccountId: input.bankAccountId ?? null,
      }),
    onSuccess: (data) => {
      qc.setQueryData([...IMPORTS_QUERY_KEY, data.id], data);
      void qc.invalidateQueries({ queryKey: IMPORTS_QUERY_KEY, exact: true });
    },
  });
}

export type LinePatch = {
  kind?: StatementLineKind;
  categoryId?: string | null;
  name?: string;
  transferKind?: TransferKind | null;
  createRule?: boolean;
  rulePattern?: string;
};

export function useUpdateLines(importId: string) {
  const qc = useQueryClient();
  const importKey = [...IMPORTS_QUERY_KEY, importId] as const;
  return useMutation({
    mutationFn: ({ lineIds, ...patch }: LinePatch & { lineIds: string[] }) =>
      lineIds.length === 1
        ? api.patch<{ import: StatementImport; appliedToOthers: number }>(`/statement-imports/${importId}/lines/${lineIds[0]}`, patch)
        : api.post<{ import: StatementImport; appliedToOthers: number }>(`/statement-imports/${importId}/lines/bulk`, { lineIds, ...patch }),
    onMutate: async (vars) => {
      await qc.cancelQueries({ queryKey: importKey });
      const prev = qc.getQueryData<StatementImport>(importKey);
      if (prev) qc.setQueryData(importKey, applyImportPatches(prev, vars.lineIds, vars));
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(importKey, ctx.prev);
    },
    onSuccess: (data, vars) => {
      qc.setQueryData(importKey, data.import);
      if (vars.createRule) void qc.invalidateQueries({ queryKey: RULES_QUERY_KEY });
    },
  });
}

function useImportAction<T>(path: 'commit' | 'discard' | 'undo') {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (importId: string) => api.post<T>(`/statement-imports/${importId}/${path}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: IMPORTS_QUERY_KEY });
      if (path !== 'discard') ENTRY_KEYS.forEach((queryKey) => void qc.invalidateQueries({ queryKey }));
    },
  });
}

export const useCommitImport = () => useImportAction<StatementCommitResult>('commit');
export const useDiscardImport = () => useImportAction<{ ok: boolean }>('discard');
export const useUndoImport = () => useImportAction<{ removed: number }>('undo');

export type BatchLinePatch = {
  decision?: StatementLineDecision | null;
  matchEntryId?: string | null;
  kind?: StatementLineKind;
  categoryId?: string | null;
  name?: string;
  transferKind?: TransferKind | null;
};

function patchStatementLine(line: StatementLine, patch: LinePatch): StatementLine {
  const kind = patch.kind ?? line.kind;
  let categoryId = patch.categoryId !== undefined ? patch.categoryId : line.categoryId;
  if (patch.kind && patch.kind !== line.kind && patch.categoryId === undefined) categoryId = null;
  if (kind !== 'expense' && kind !== 'income') categoryId = null;
  return {
    ...line,
    kind,
    categoryId,
    ...(patch.name !== undefined && { name: patch.name }),
    ...(patch.transferKind !== undefined && { transferKind: patch.transferKind }),
    ...(patch.kind !== undefined || patch.categoryId !== undefined ? { categorySource: 'manual' as const } : {}),
  };
}

function rebuildImportSummary(lines: StatementLine[]): StatementImport['summary'] {
  const pending = lines.filter((l) => l.status === 'pending');
  const sum = (arr: StatementLine[]) => Math.round(arr.reduce((s, l) => s + Math.abs(l.amount), 0) * 100) / 100;
  return {
    pending: pending.length,
    expenses: pending.filter((l) => l.kind === 'expense').length,
    incomes: pending.filter((l) => l.kind === 'income').length,
    donations: pending.filter((l) => l.kind === 'donation').length,
    investments: pending.filter((l) => l.kind === 'investment').length,
    transfers: pending.filter((l) => l.kind === 'transfer').length,
    ignored: pending.filter((l) => l.kind === 'ignore').length,
    uncategorized: pending.filter((l) => (l.kind === 'expense' || l.kind === 'income') && !l.categoryId).length,
    possibleDuplicates: pending.filter((l) => l.possibleDuplicate).length,
    duplicates: lines.filter((l) => l.status === 'duplicate').length,
    totalOut: sum(pending.filter((l) => l.kind === 'expense')),
    totalIn: sum(pending.filter((l) => l.kind === 'income')),
  };
}

function applyImportPatches(imp: StatementImport, lineIds: string[], patch: LinePatch): StatementImport {
  const ids = new Set(lineIds);
  const lines = imp.lines.map((l) => (ids.has(l.id) ? patchStatementLine(l, patch) : l));
  return { ...imp, lines, summary: rebuildImportSummary(lines) };
}

function patchBatchLine(line: StatementBatchLine, patch: BatchLinePatch): StatementBatchLine {
  let kind = patch.kind ?? line.kind;
  let categoryId = patch.categoryId !== undefined ? patch.categoryId : line.categoryId;
  let transferKind = patch.transferKind !== undefined ? patch.transferKind : line.transferKind;
  const decision = patch.decision !== undefined ? patch.decision : line.decision;
  let matchEntryId = patch.matchEntryId !== undefined ? patch.matchEntryId : line.matchEntryId;
  const name = patch.name !== undefined ? patch.name : line.name;

  if (patch.decision === 'ignore' || decision === 'ignore') {
    return { ...line, decision: 'ignore', kind: 'ignore', categoryId: null, transferKind: null, matchEntryId: null, name };
  }
  if (patch.decision === null) {
    matchEntryId = null;
    if (!patch.kind) kind = line.amount < 0 ? 'expense' : 'income';
  }
  if (decision === 'link' && patch.matchEntryId !== undefined) {
    matchEntryId = patch.matchEntryId;
  }
  if (decision === 'create') {
    matchEntryId = null;
    if (kind === 'ignore') kind = line.amount < 0 ? 'expense' : 'income';
    if (patch.kind && patch.kind !== 'ignore') kind = patch.kind;
    if (kind !== 'expense' && kind !== 'income') categoryId = null;
    if (kind !== 'transfer') transferKind = null;
    else if (!transferKind) transferKind = 'between_accounts';
  }
  if (patch.kind && patch.kind !== line.kind && patch.categoryId === undefined && kind !== 'expense' && kind !== 'income') {
    categoryId = null;
  }
  return { ...line, decision, kind, categoryId, transferKind, matchEntryId, name };
}

function applyBatchPatches(batch: StatementBatch, lineIds: string[], patch: BatchLinePatch): StatementBatch {
  const ids = new Set(lineIds);
  const map = (l: StatementBatchLine) => (ids.has(l.id) ? patchBatchLine(l, patch) : l);
  const toDecide = batch.toDecide.map(map);
  const matched = batch.matched.map(map);
  const all = [...toDecide, ...matched];
  return {
    ...batch,
    toDecide,
    matched,
    summary: {
      ...batch.summary,
      undecided: toDecide.filter((l) => !l.decision).length,
      toCreate: all.filter((l) => l.decision === 'create').length,
      toLink: all.filter((l) => l.decision === 'link').length,
      toIgnore: all.filter((l) => l.decision === 'ignore').length,
    },
  };
}

export function useStatementBatches() {
  return useQuery({ queryKey: BATCHES_QUERY_KEY, queryFn: () => api.get<StatementBatchListItem[]>('/statement-batches') });
}

export function useStatementBatch(id: string | null) {
  return useQuery({
    queryKey: [...BATCHES_QUERY_KEY, id],
    queryFn: () => api.get<StatementBatch>(`/statement-batches/${id}`),
    enabled: !!id,
  });
}

export function useCreateBatch() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (files: { file: File; bankAccountId: string }[]) =>
      api.post<StatementBatch>('/statement-batches', {
        files: await Promise.all(
          files.map(async (item) => ({
            fileName: item.file.name,
            contentBase64: await fileToBase64(item.file),
            bankAccountId: item.bankAccountId,
          })),
        ),
      }),
    onSuccess: (data) => {
      qc.setQueryData([...BATCHES_QUERY_KEY, data.id], data);
      void qc.invalidateQueries({ queryKey: BATCHES_QUERY_KEY, exact: true });
    },
  });
}

function rememberBatch(qc: ReturnType<typeof useQueryClient>, batchId: string, batch: StatementBatch) {
  qc.setQueryData([...BATCHES_QUERY_KEY, batchId], batch);
}

export function useUpdateBatchLine(batchId: string) {
  const qc = useQueryClient();
  const batchKey = [...BATCHES_QUERY_KEY, batchId] as const;
  return useMutation({
    mutationFn: ({ lineId, ...patch }: BatchLinePatch & { lineId: string }) =>
      api.patch<StatementBatch>(`/statement-batches/${batchId}/lines/${lineId}`, patch),
    onMutate: async ({ lineId, ...patch }) => {
      await qc.cancelQueries({ queryKey: batchKey });
      const prev = qc.getQueryData<StatementBatch>(batchKey);
      if (prev) qc.setQueryData(batchKey, applyBatchPatches(prev, [lineId], patch));
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(batchKey, ctx.prev);
    },
    onSuccess: (data) => rememberBatch(qc, batchId, data),
  });
}

export function useUpdateBatchLines(batchId: string) {
  const qc = useQueryClient();
  const batchKey = [...BATCHES_QUERY_KEY, batchId] as const;
  return useMutation({
    mutationFn: ({ lineIds, ...patch }: BatchLinePatch & { lineIds: string[] }) =>
      api.post<StatementBatch>(`/statement-batches/${batchId}/lines/bulk`, { lineIds, ...patch }),
    onMutate: async ({ lineIds, ...patch }) => {
      await qc.cancelQueries({ queryKey: batchKey });
      const prev = qc.getQueryData<StatementBatch>(batchKey);
      if (prev) qc.setQueryData(batchKey, applyBatchPatches(prev, lineIds, patch));
      return { prev };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.prev) qc.setQueryData(batchKey, ctx.prev);
    },
    onSuccess: (data) => rememberBatch(qc, batchId, data),
  });
}

function useBatchAction<T>(path: 'commit' | 'discard' | 'undo') {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (batchId: string) => api.post<T>(`/statement-batches/${batchId}/${path}`),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: BATCHES_QUERY_KEY });
      void qc.invalidateQueries({ queryKey: IMPORTS_QUERY_KEY });
      if (path !== 'discard') ENTRY_KEYS.forEach((queryKey) => void qc.invalidateQueries({ queryKey }));
    },
  });
}

export const useCommitBatch = () => useBatchAction<StatementBatchCommitResult>('commit');
export const useDiscardBatch = () => useBatchAction<{ ok: boolean }>('discard');
export const useUndoBatch = () => useBatchAction<{ removed: number }>('undo');

export function useCategorizationRules() {
  return useQuery({ queryKey: RULES_QUERY_KEY, queryFn: () => api.get<CategorizationRule[]>('/categorization-rules') });
}

export function useDeleteRule() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => api.delete(`/categorization-rules/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: RULES_QUERY_KEY }),
  });
}
