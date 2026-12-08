'use client';

import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useSpaceSelection } from '@/hooks/use-spaces';
import type { NetWorthData, NetWorthRange } from '@/types';

export const NET_WORTH_KEY = ['net-worth'] as const;

/** Patrimônio líquido do espaço escolhido (ou consolidado), com o histórico mês a mês. */
export function useNetWorth(range: NetWorthRange) {
  const [space] = useSpaceSelection();
  return useQuery({
    queryKey: [...NET_WORTH_KEY, space, range],
    queryFn: () => api.get<NetWorthData>(`/net-worth?range=${range}`),
    staleTime: 60_000,
  });
}
