'use client';

import { useBankAccounts } from '@/hooks/use-bank-accounts';
import { useBusinessEnabled } from '@/hooks/use-finance-scope';
import { useActiveSpaces } from '@/hooks/use-spaces';
import type { EntryExtras } from '@/types';

function scopeLabel(scope: 'personal' | 'business' | 'mixed', label?: string) {
  if (scope === 'mixed') return 'PF+PJ';
  if (scope === 'business') return label ?? 'PJ';
  return 'PF';
}

export function ScopeTag({ scope, label }: { scope: 'personal' | 'business' | 'mixed'; label?: string }) {
  return <span>{scopeLabel(scope, label)}</span>;
}

/** Texto curto "dia 5 · Itaú · PJ" para a linha do lançamento. */
export function EntryExtrasMeta({ entry, recurring = false }: { entry: EntryExtras; recurring?: boolean }) {
  const { data: accounts } = useBankAccounts();
  const businessEnabled = useBusinessEnabled();
  const { spaces, businesses } = useActiveSpaces();
  const space = entry.spaceId ? spaces.find((s) => s.id === entry.spaceId) : undefined;
  const spaceName = space?.kind === 'business' && businesses.length > 1 ? space.name : undefined;
  const account = entry.bankAccountId ? accounts?.find((a) => a.id === entry.bankAccountId) : undefined;
  const showScope = businessEnabled || entry.scope === 'business';
  const parts = [
    entry.day ? (recurring ? `todo dia ${entry.day}` : `dia ${entry.day}`) : null,
    account?.name,
    showScope ? scopeLabel(entry.scope ?? 'personal', spaceName) : null,
  ].filter(Boolean);

  if (!parts.length) return null;
  return <span> · {parts.join(' · ')}</span>;
}
