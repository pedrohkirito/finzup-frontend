'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { invalidateQueriesLater, optimisticId, patchQueriesData, restoreQueriesData } from '@/lib/optimistic-cache';
import type { Category, CategoryKind, CategoryMonthDetail, FinanceScope } from '@/types';

export const CATEGORIES_QUERY_KEY = ['categories'] as const;

/** Tudo que mostra categorias ou orçamentos e precisa recarregar depois de mudar uma categoria. */
export const CATEGORY_RELATED_KEYS = [
  ['categories'],
  ['receivables'],
  ['pockets'],
  ['budget-templates'],
  ['budgets'],
  ['summary'],
  ['incomes'],
  ['expenses'],
  ['donations'],
  ['reports'],
  ['category-detail'],
];

export function useCategories(
  options: { includeArchived?: boolean; scope?: FinanceScope; spaceId?: string; enabled?: boolean } = {},
) {
  const params = new URLSearchParams();
  if (options.includeArchived) params.set('includeArchived', 'true');
  if (options.spaceId) params.set('spaceId', options.spaceId);
  else if (options.scope) params.set('scope', options.scope);
  const qs = params.toString();
  return useQuery({
    queryKey: [
      ...CATEGORIES_QUERY_KEY,
      options.spaceId ?? options.scope ?? 'all',
      options.includeArchived ? 'archived' : 'active',
    ],
    queryFn: () => api.get<Category[]>(`/categories${qs ? `?${qs}` : ''}`),
    staleTime: 60_000,
    enabled: options.enabled ?? true,
  });
}

export function filterCategories(list: Category[] | undefined, kind: CategoryKind, scope?: FinanceScope) {
  return (list ?? []).filter((c) => c.kind === kind && !c.archived && (!scope || c.scope === scope));
}

export function useInvalidateCategories() {
  const queryClient = useQueryClient();
  return () => invalidateQueriesLater(queryClient, CATEGORY_RELATED_KEYS);
}

export function useCreateCategory() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateCategories();
  return useMutation({
    mutationFn: (data: { name: string; kind: CategoryKind; scope?: FinanceScope; spaceId?: string; defaultLimit?: number }) =>
      api.post<Category>('/categories', data),
    onMutate: async (data) => {
      await queryClient.cancelQueries({ queryKey: CATEGORIES_QUERY_KEY });
      const draft: Category = {
        id: optimisticId(),
        name: data.name,
        kind: data.kind,
        scope: data.scope ?? 'personal',
        spaceId: data.spaceId,
        defaultLimit: data.defaultLimit ?? 0,
        sortOrder: 999,
        isDefault: false,
        archived: false,
      };
      const snapshots = patchQueriesData<Category[]>(queryClient, CATEGORIES_QUERY_KEY, (list) => [...list, draft]);
      return { snapshots, draftId: draft.id };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.snapshots) restoreQueriesData(queryClient, ctx.snapshots);
    },
    onSuccess: (created, _vars, ctx) => {
      if (ctx?.draftId) {
        patchQueriesData<Category[]>(queryClient, CATEGORIES_QUERY_KEY, (list) =>
          list.map((c) => (c.id === ctx.draftId ? created : c)),
        );
      }
      invalidate();
    },
  });
}

export function useUpdateCategory() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateCategories();
  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; name?: string; defaultLimit?: number; archived?: boolean }) =>
      api.patch<Category>(`/categories/${id}`, data),
    onMutate: async ({ id, ...patch }) => {
      await queryClient.cancelQueries({ queryKey: CATEGORIES_QUERY_KEY });
      const snapshots = patchQueriesData<Category[]>(queryClient, CATEGORIES_QUERY_KEY, (list) =>
        list.map((c) => (c.id === id ? { ...c, ...patch } : c)),
      );
      return { snapshots };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.snapshots) restoreQueriesData(queryClient, ctx.snapshots);
    },
    onSuccess: (updated) => {
      patchQueriesData<Category[]>(queryClient, CATEGORIES_QUERY_KEY, (list) =>
        list.map((c) => (c.id === updated.id ? updated : c)),
      );
      invalidate();
    },
  });
}

export function useDeleteCategory() {
  const queryClient = useQueryClient();
  const invalidate = useInvalidateCategories();
  return useMutation({
    mutationFn: (id: string) =>
      api.delete<{ archived: boolean; deleted: boolean; linkedEntries: number; message: string }>(`/categories/${id}`),
    onMutate: async (id) => {
      await queryClient.cancelQueries({ queryKey: CATEGORIES_QUERY_KEY });
      const snapshots = patchQueriesData<Category[]>(queryClient, CATEGORIES_QUERY_KEY, (list) =>
        list.map((c) => (c.id === id ? { ...c, archived: true } : c)),
      );
      return { snapshots };
    },
    onError: (_err, _vars, ctx) => {
      if (ctx?.snapshots) restoreQueriesData(queryClient, ctx.snapshots);
    },
    onSuccess: (result, id) => {
      if (result.deleted) {
        patchQueriesData<Category[]>(queryClient, CATEGORIES_QUERY_KEY, (list) => list.filter((c) => c.id !== id));
      }
      invalidate();
    },
  });
}

export function useAddDefaultCategories() {
  const invalidate = useInvalidateCategories();
  return useMutation({
    mutationFn: (target: { scope?: FinanceScope; spaceId?: string }) =>
      api.post<{ created: number }>('/categories/defaults', target),
    onSuccess: () => invalidate(),
  });
}

/** Salva a ordem das categorias (arrastar e soltar): atualiza na hora e desfaz se a API falhar. */
export function useReorderCategories() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (ids: string[]) => api.put<{ updated: number }>('/categories/order', { ids }),
    // Síncrono de propósito: se o onMutate for async, o dnd-kit pinta um frame com a ordem antiga (piscada).
    onMutate: (ids) => {
      void queryClient.cancelQueries({ queryKey: CATEGORIES_QUERY_KEY });
      const positions = new Map(ids.map((id, index) => [id, index]));
      const snapshots = patchQueriesData<Category[]>(queryClient, CATEGORIES_QUERY_KEY, (list) =>
        list.map((c) => (positions.has(c.id) ? { ...c, position: positions.get(c.id)! } : c)),
      );
      return { snapshots };
    },
    onError: (_err, _ids, ctx) => {
      if (ctx?.snapshots) restoreQueriesData(queryClient, ctx.snapshots);
    },
  });
}

/** Detalhe de uma categoria no mês: histórico, limite e lançamentos. */
export function useCategoryMonthDetail(monthId: string | undefined, categoryId: string | undefined, enabled = true) {
  return useQuery({
    queryKey: ['category-detail', monthId, categoryId],
    queryFn: () => api.get<CategoryMonthDetail>(`/months/${monthId}/budgets/${categoryId}`),
    enabled: enabled && !!monthId && !!categoryId,
  });
}
