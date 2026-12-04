'use client';

import { useState } from 'react';
import { Check, Loader2, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogForm, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useSaveIncomeSettings, useSavePlanIncomeSettings } from '@/hooks/use-income-plan';
import { ApiError } from '@/lib/api';
import { cn, formatCurrency } from '@/lib/utils';
import type { IncomePlanSource, IncomeSourcesSelection } from '@/types';

const keyOf = (source: IncomePlanSource) => source.id ?? 'sem-categoria';

function SourceRow({
  source,
  checked,
  onChange,
}: {
  source: IncomePlanSource;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <li>
      <button
        type="button"
        role="checkbox"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className={cn(
          'flex min-h-14 w-full items-center gap-3 rounded-2xl border p-3 text-left transition-colors',
          checked
            ? 'border-brand-500/40 bg-brand-500/[0.04] dark:border-brand-400/30 dark:bg-brand-400/[0.06]'
            : 'border-slate-200/70 dark:border-white/10',
        )}
      >
        <span
          className={cn(
            'flex h-6 w-6 shrink-0 items-center justify-center rounded-md border-2 transition-colors',
            checked ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 dark:border-slate-600',
          )}
          aria-hidden
        >
          {checked && <Check className="h-4 w-4" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-semibold text-slate-900 dark:text-white">{source.name}</span>
          <span className="block text-xs text-slate-500 dark:text-slate-400">
            {source.count === 0
              ? 'Sem lançamentos neste mês'
              : `${source.count} ${source.count === 1 ? 'lançamento' : 'lançamentos'} neste mês`}
          </span>
        </span>
        <span
          className={cn(
            'shrink-0 text-sm font-bold tabular-nums',
            checked ? 'text-slate-900 dark:text-white' : 'text-slate-400 line-through',
          )}
        >
          {formatCurrency(source.amount)}
        </span>
      </button>
    </li>
  );
}

function SourcesForm({
  plan,
  spaceId,
  variant,
  onDone,
}: {
  plan: IncomeSourcesSelection;
  spaceId: string;
  variant: 'month' | 'plan';
  onDone: () => void;
}) {
  const monthSave = useSaveIncomeSettings(spaceId);
  const planSave = useSavePlanIncomeSettings(spaceId);
  const save = variant === 'plan' ? planSave : monthSave;
  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(plan.sources.map((s) => [keyOf(s), s.included])),
  );
  const [error, setError] = useState<string | null>(null);

  const sources = plan.sources;
  const chosen = sources.filter((s) => selected[keyOf(s)]);
  const allChecked = sources.length > 0 && chosen.length === sources.length;
  const total = chosen.reduce((sum, s) => sum + s.amount, 0);
  const changed = sources.some((s) => !!selected[keyOf(s)] !== s.included);

  const submit = async () => {
    setError(null);
    try {
      await save.mutateAsync({
        excludedCategoryIds: sources.filter((s) => s.id !== null && !selected[keyOf(s)]).map((s) => s.id as string),
        includeUncategorized: sources.find((s) => s.id === null) ? !!selected['sem-categoria'] : plan.settings.includeUncategorized,
      });
      onDone();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível salvar. Tente de novo.');
    }
  };

  return (
    <DialogForm
      onSubmit={(e) => {
        e.preventDefault();
        void submit();
      }}
      footer={
        <>
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancelar
          </Button>
          <Button type="submit" disabled={!changed || save.isPending}>
            {save.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            Salvar
          </Button>
        </>
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {variant === 'plan' ? 'Receita do orçamento:' : 'Receita na comparação:'}{' '}
          <span className="font-bold tabular-nums text-slate-900 dark:text-white">{formatCurrency(total)}</span>
        </p>
        <button
          type="button"
          onClick={() => setSelected(Object.fromEntries(sources.map((s) => [keyOf(s), !allChecked])))}
          className="-mx-2 flex min-h-11 items-center px-2 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300"
        >
          {allChecked ? 'Desmarcar todas' : 'Marcar todas'}
        </button>
      </div>

      {sources.length === 0 ? (
        <p className="py-4 text-center text-sm text-slate-500">Você ainda não tem categorias de receita.</p>
      ) : (
        <ul className="space-y-2.5">
          {sources.map((source) => (
            <SourceRow
              key={keyOf(source)}
              source={source}
              checked={!!selected[keyOf(source)]}
              onChange={(v) => setSelected((s) => ({ ...s, [keyOf(source)]: v }))}
            />
          ))}
        </ul>
      )}

      <p className="text-xs text-slate-400">
        {variant === 'plan'
          ? 'A escolha vale só para a visão Orçamento, em todos os meses. Sem escolha, usa a mesma seleção da comparação do mês. Categorias de receita novas entram sozinhas.'
          : 'A escolha fica salva na sua conta e vale para todos os meses. Categorias de receita novas entram sozinhas.'}
      </p>
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </DialogForm>
  );
}

export function IncomeSourcesDialog({
  open,
  onOpenChange,
  plan,
  spaceId,
  variant = 'month',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  plan: IncomeSourcesSelection | undefined;
  spaceId: string;
  /** `plan`: seleção própria da visão Orçamento. */
  variant?: 'month' | 'plan';
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-center gap-2 sm:justify-start">
            <SlidersHorizontal className="h-5 w-5 text-brand-500" /> {variant === 'plan' ? 'Receitas do orçamento' : 'Receitas da comparação'}
          </DialogTitle>
          <DialogDescription>
            {variant === 'plan'
              ? 'Marque as receitas que contam no orçamento padrão. Desmarque o que é eventual ou não é seu.'
              : 'Marque as receitas que devem entrar na conta do orçamento. Desmarque o que é eventual ou não é seu.'}
          </DialogDescription>
        </DialogHeader>
        {plan && <SourcesForm key={plan.sources.map((s) => `${keyOf(s)}:${s.included}`).join('|')} plan={plan} spaceId={spaceId} variant={variant} onDone={() => onOpenChange(false)} />}
      </DialogContent>
    </Dialog>
  );
}
