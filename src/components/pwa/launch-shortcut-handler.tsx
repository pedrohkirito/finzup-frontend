'use client';

import { useEffect } from 'react';
import { useQuickAdd } from '@/components/despesas/quick-expense-dialog';

/**
 * Atalhos do app instalado: "/dashboard?novo=despesa" abre a despesa avulsa rápida.
 * ("?novo=receita" é tratado na tela de Receitas.) Remove o parâmetro para não reabrir ao recarregar.
 */
export function LaunchShortcutHandler() {
  const { openQuickExpense } = useQuickAdd();

  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get('novo') !== 'despesa') return;
    url.searchParams.delete('novo');
    window.history.replaceState(null, '', url.pathname + url.search + url.hash);
    openQuickExpense();
  }, [openQuickExpense]);

  return null;
}
