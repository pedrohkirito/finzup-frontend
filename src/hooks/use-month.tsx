'use client';

import { createContext, useCallback, useContext, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { setUnlockedClosedMonth } from '@/lib/edit-closed-month';
import type { FinancialMonth } from '@/types';

const MonthContext = createContext<{
  selectedMonthId: string | null;
  setSelectedMonthId: (id: string) => void;
  /** Mês fechado liberado para edição sem reabrir (vale até trocar de mês ou recarregar). */
  unlockedClosedMonthId: string | null;
  setUnlockedClosedMonthId: (id: string | null) => void;
}>({ selectedMonthId: null, setSelectedMonthId: () => {}, unlockedClosedMonthId: null, setUnlockedClosedMonthId: () => {} });

export function MonthProvider({ children }: { children: React.ReactNode }) {
  const [selectedMonthId, setSelected] = useState<string | null>(null);
  const [unlockedClosedMonthId, setUnlocked] = useState<string | null>(null);

  const setUnlockedClosedMonthId = useCallback((id: string | null) => {
    setUnlockedClosedMonth(id);
    setUnlocked(id);
  }, []);

  const setSelectedMonthId = useCallback((id: string) => {
    setSelected(id);
    // Trocar de mês tranca de novo o mês fechado liberado.
    setUnlockedClosedMonth(null);
    setUnlocked(null);
  }, []);

  return (
    <MonthContext.Provider value={{ selectedMonthId, setSelectedMonthId, unlockedClosedMonthId, setUnlockedClosedMonthId }}>
      {children}
    </MonthContext.Provider>
  );
}

export const useMonthStore = () => useContext(MonthContext);

/** O mês aceita lançamentos e edições: aberto, ou fechado e liberado pelo usuário. */
export function useIsMonthEditable(month: Pick<FinancialMonth, 'id' | 'status'> | null | undefined) {
  const { unlockedClosedMonthId } = useMonthStore();
  if (!month) return false;
  return month.status === 'open' || month.id === unlockedClosedMonthId;
}

export function useCurrentMonth() {
  return useQuery({
    queryKey: ['months', 'current'],
    queryFn: () => api.get<FinancialMonth>('/months/current'),
  });
}

export function useMonths() {
  return useQuery({
    queryKey: ['months'],
    queryFn: () => api.get<FinancialMonth[]>('/months'),
  });
}
