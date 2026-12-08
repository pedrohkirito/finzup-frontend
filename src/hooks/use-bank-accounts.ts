'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import type { BankAccount } from '@/types';

export const BANK_ACCOUNTS_QUERY_KEY = ['bank-accounts'] as const;

/**
 * Contas com saldo. `fresh` refaz a busca ao montar (os saldos mudam com qualquer lançamento ligado);
 * os formulários usam a lista em cache.
 */
export function useBankAccounts(options: { fresh?: boolean } = {}) {
  return useQuery({
    queryKey: BANK_ACCOUNTS_QUERY_KEY,
    queryFn: () => api.get<BankAccount[]>('/bank-accounts'),
    staleTime: 60_000,
    ...(options.fresh && { refetchOnMount: 'always' as const }),
  });
}

/**
 * Conta que já vem escolhida num lançamento novo do espaço: a marcada como padrão (estrela em Configurações)
 * ou, sem padrão, a única conta do espaço. Com várias contas e nenhuma padrão, não escolhe nenhuma.
 */
export function pickDefaultBankAccount(accounts: BankAccount[] | undefined, spaceId: string | undefined): string | null {
  if (!accounts || !spaceId) return null;
  const inSpace = accounts.filter((a) => a.spaceId === spaceId);
  return inSpace.find((a) => a.isDefault)?.id ?? (inSpace.length === 1 ? inSpace[0].id : null);
}
