'use client';

import { useMemo, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { useBankAccounts } from '@/hooks/use-bank-accounts';
import { useSpaces } from '@/hooks/use-spaces';
import { entryMatchesQuery } from '@/lib/entry-search';
import { cn } from '@/lib/utils';

type AccountRefs = {
  bankAccountId?: string | null;
  fromBankAccountId?: string | null;
  toBankAccountId?: string | null;
  spaceId?: string | null;
  fromSpaceId?: string | null;
  toSpaceId?: string | null;
};

export function useEntryFilter<T extends object>(items: T[]) {
  const [query, setQuery] = useState('');
  const { data: accounts } = useBankAccounts();
  const { data: spacesData } = useSpaces();
  const names = useMemo(() => new Map((accounts ?? []).map((account) => [account.id, account.name])), [accounts]);
  const spaces = useMemo(
    () => new Map((spacesData?.spaces ?? []).map((space) => [space.id, space.name])),
    [spacesData?.spaces],
  );

  const filtered = useMemo(() => {
    const term = query.trim();
    if (!term) return items;
    return items.filter((item) => {
      const refs = item as AccountRefs;
      return entryMatchesQuery(item, term, [
        refs.bankAccountId ? names.get(refs.bankAccountId) : null,
        refs.fromBankAccountId ? names.get(refs.fromBankAccountId) : null,
        refs.toBankAccountId ? names.get(refs.toBankAccountId) : null,
        refs.spaceId ? spaces.get(refs.spaceId) : null,
        refs.fromSpaceId ? spaces.get(refs.fromSpaceId) : null,
        refs.toSpaceId ? spaces.get(refs.toSpaceId) : null,
      ]);
    });
  }, [items, names, query, spaces]);

  return { query, setQuery, filtered, active: query.trim().length > 0 };
}

export function EntrySearchField({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (value: string) => void;
  className?: string;
}) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <Input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder="Pesquisar lançamentos"
        aria-label="Pesquisar lançamentos"
        className="h-11 pl-9 md:h-10 pr-9 [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button
          type="button"
          aria-label="Limpar pesquisa"
          className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-white/[0.06] dark:hover:text-slate-300"
          onClick={() => onChange('')}
        >
          <X className="h-4 w-4" />
        </button>
      ) : null}
    </div>
  );
}

export function EntrySearchEmpty() {
  return <p className="px-1 text-sm text-slate-500 dark:text-slate-400">Nenhum lançamento encontrado.</p>;
}
