'use client';

import { useState } from 'react';
import { AlertTriangle, ArrowDown, ArrowUp, Check, Equal, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Dialog, DialogContent, DialogDescription, DialogForm, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useApplyBudgetLimits, useBudgetSuggestions } from '@/hooks/use-budget-suggestions';
import { CategoryIcon } from '@/components/categories/category-icon';
import { categoryColor } from '@/lib/category-visuals';
import { ApiError } from '@/lib/api';
import { cn, formatCurrency } from '@/lib/utils';
import type { BudgetSuggestionItem, BudgetSuggestions } from '@/types';

/** Já vem marcada a sugestão que muda algo e tem base no histórico. As de referência pela renda o usuário escolhe. */
function defaultSelected(item: BudgetSuggestionItem) {
  return item.change !== 'same' && item.confidence !== 'low';
}

function Guidance({ guidance }: { guidance: NonNullable<BudgetSuggestions['guidance']> }) {
  const parts = [
    { key: 'needs', label: 'Essenciais', bucket: guidance.needs, color: '#0ea5e9' },
    { key: 'wants', label: 'Desejos', bucket: guidance.wants, color: '#f59e0b' },
    { key: 'savings', label: 'Sobra', bucket: guidance.savings, color: '#22bd7b' },
  ];
  const positive = parts.map((p) => ({ ...p, width: Math.max(0, p.bucket.pct) }));
  const sum = positive.reduce((s, p) => s + p.width, 0) + (guidance.other / guidance.income) * 100;
  const scale = sum > 100 ? 100 / sum : 1;
  return (
    <div className="rounded-xl border border-slate-200/70 p-3 dark:border-white/10">
      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
        Com as sugestões, sua renda de {formatCurrency(guidance.income)} fica assim (referência 50/30/20):
      </p>
      <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10" aria-hidden>
        {positive.map((p) => (
          <div key={p.key} style={{ width: `${p.width * scale}%`, backgroundColor: p.color }} />
        ))}
        {guidance.other > 0 && (
          <div style={{ width: `${(guidance.other / guidance.income) * 100 * scale}%` }} className="bg-slate-400" />
        )}
      </div>
      <ul className="mt-2 grid grid-cols-3 gap-2 text-xs">
        {parts.map((p) => (
          <li key={p.key} className="min-w-0">
            <span className="flex items-center gap-1.5 text-slate-500 dark:text-slate-400">
              <span className="h-2 w-2 shrink-0 rounded-full" style={{ backgroundColor: p.color }} />
              <span className="truncate">{p.label}</span>
            </span>
            <span className="font-bold tabular-nums text-slate-900 dark:text-white">{Math.round(p.bucket.pct)}%</span>
            <span className="text-slate-400"> · ideal {p.bucket.target}%</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function ChangeBadge({ item }: { item: BudgetSuggestionItem }) {
  if (item.change === 'same') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-slate-500/10 px-2 py-0.5 text-[11px] font-semibold text-slate-600 dark:text-slate-400">
        <Equal className="h-3 w-3" /> Igual
      </span>
    );
  }
  if (item.change === 'new') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-brand-500/15 px-2 py-0.5 text-[11px] font-semibold text-brand-700 dark:text-brand-300">
        <Sparkles className="h-3 w-3" /> Novo limite
      </span>
    );
  }
  const up = item.change === 'up';
  const Icon = up ? ArrowUp : ArrowDown;
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold',
        up ? 'bg-amber-500/15 text-amber-700 dark:text-amber-400' : 'bg-brand-green-500/15 text-brand-green-700 dark:text-brand-green-400',
      )}
    >
      <Icon className="h-3 w-3" /> {up ? 'Aumenta' : 'Reduz'}
    </span>
  );
}

function SuggestionRow({
  item,
  index,
  checked,
  value,
  onCheck,
  onValue,
}: {
  item: BudgetSuggestionItem;
  index: number;
  checked: boolean;
  value: number;
  onCheck: (v: boolean) => void;
  onValue: (v: number) => void;
}) {
  const color = categoryColor(index);
  const history =
    item.basis === 'income_share'
      ? 'Referência pela renda'
      : `${item.lastMonthSpent != null ? `Último mês ${formatCurrency(item.lastMonthSpent)} · ` : ''}média ${formatCurrency(item.average)}`;
  return (
    <li
      className={cn(
        'rounded-2xl border p-3 transition-colors',
        checked
          ? 'border-brand-500/40 bg-brand-500/[0.04] dark:border-brand-400/30 dark:bg-brand-400/[0.06]'
          : 'border-slate-200/70 dark:border-white/10',
      )}
    >
      <div className="flex items-start gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={checked}
          aria-label={`Aceitar sugestão de ${item.name}`}
          onClick={() => onCheck(!checked)}
          className="-m-1.5 flex h-11 w-11 shrink-0 items-center justify-center"
        >
          <span
            className={cn(
              'flex h-6 w-6 items-center justify-center rounded-md border-2 transition-colors',
              checked ? 'border-emerald-600 bg-emerald-600 text-white' : 'border-slate-300 dark:border-slate-600',
            )}
          >
            {checked && <Check className="h-4 w-4" />}
          </span>
        </button>
        <span
          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl"
          style={{ backgroundColor: `${color}22`, color }}
          aria-hidden
        >
          <CategoryIcon name={item.name} className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">{item.name}</p>
            <ChangeBadge item={item} />
          </div>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{history}</p>
        </div>
      </div>
      <div className="mt-2 flex items-center gap-3 pl-12">
        <div className="shrink-0 text-xs text-slate-500 dark:text-slate-400">
          <span className="block">Atual</span>
          <span className="font-semibold tabular-nums text-slate-700 dark:text-slate-200">
            {item.currentLimit > 0 ? formatCurrency(item.currentLimit) : 'sem limite'}
          </span>
        </div>
        <span className="text-slate-300 dark:text-slate-600" aria-hidden>
          →
        </span>
        <CurrencyInput
          value={value}
          onChange={onValue}
          aria-label={`Limite sugerido para ${item.name}`}
          className="h-11 min-w-0 flex-1"
        />
      </div>
      <p className="mt-2 pl-12 text-[11px] leading-snug text-slate-400">{item.reason}</p>
    </li>
  );
}

function SuggestionForm({
  data,
  monthId,
  isMonthOpen,
  monthTitle,
  onDone,
}: {
  data: BudgetSuggestions;
  monthId: string | null;
  isMonthOpen: boolean;
  monthTitle: string;
  onDone: () => void;
}) {
  const apply = useApplyBudgetLimits(monthId);
  const items = data.items;
  const [selected, setSelected] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(items.map((i) => [i.templateId, defaultSelected(i)])),
  );
  const [values, setValues] = useState<Record<string, number>>(() =>
    Object.fromEntries(items.map((i) => [i.templateId, i.suggestedLimit])),
  );
  const [error, setError] = useState<string | null>(null);

  const chosen = items.filter((i) => selected[i.templateId]);
  const allChecked = items.length > 0 && chosen.length === items.length;
  const totalAfter = items.reduce(
    (sum, i) => sum + (selected[i.templateId] ? (values[i.templateId] ?? 0) : i.currentLimit),
    0,
  );
  const income = data.income;

  const submit = async () => {
    setError(null);
    try {
      await apply.mutateAsync(chosen.map((i) => ({ templateId: i.templateId, limit: values[i.templateId] ?? i.suggestedLimit })));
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
          <Button type="submit" disabled={chosen.length === 0 || apply.isPending}>
            {apply.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Check className="h-4 w-4" />}
            {chosen.length === 0 ? 'Escolha ao menos uma' : `Aplicar ${chosen.length} ${chosen.length === 1 ? 'limite' : 'limites'}`}
          </Button>
        </>
      }
    >
      {data.historyLevel !== 'good' && (
        <div className="flex gap-2.5 rounded-xl bg-amber-500/10 p-3 text-xs text-amber-800 dark:text-amber-300">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            {data.historyLevel === 'none'
              ? 'Você ainda não tem mês fechado, então estes valores são só uma referência pela sua renda.'
              : `Você tem só ${data.monthsAnalyzed.length} ${data.monthsAnalyzed.length === 1 ? 'mês fechado' : 'meses fechados'}. A sugestão é aproximada e melhora conforme você fecha mais meses.`}
          </p>
        </div>
      )}

      {data.guidance && <Guidance guidance={data.guidance} />}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Total dos limites após aplicar:{' '}
          <span className={cn('font-bold tabular-nums', income > 0 && totalAfter > income ? 'text-red-600 dark:text-red-400' : 'text-slate-900 dark:text-white')}>
            {formatCurrency(totalAfter)}
          </span>
          {income > 0 && <span> · {Math.round((totalAfter / income) * 100)}% da renda</span>}
        </p>
        <button
          type="button"
          onClick={() => setSelected(Object.fromEntries(items.map((i) => [i.templateId, !allChecked])))}
          className="-mx-2 flex min-h-11 items-center px-2 text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300"
        >
          {allChecked ? 'Desmarcar todas' : 'Aceitar todas'}
        </button>
      </div>
      {income > 0 && totalAfter > income && (
        <p className="-mt-2 text-xs text-red-600 dark:text-red-400">Os limites somados passam da sua renda média de {formatCurrency(income)}.</p>
      )}

      <ul className="space-y-2.5">
        {items.map((item, index) => (
          <SuggestionRow
            key={item.templateId}
            item={item}
            index={index}
            checked={!!selected[item.templateId]}
            value={values[item.templateId] ?? item.suggestedLimit}
            onCheck={(v) => setSelected((s) => ({ ...s, [item.templateId]: v }))}
            onValue={(v) => setValues((s) => ({ ...s, [item.templateId]: v }))}
          />
        ))}
      </ul>

      {data.withoutSuggestion.length > 0 && (
        <p className="text-xs text-slate-400">Sem sugestão por falta de gastos: {data.withoutSuggestion.join(', ')}.</p>
      )}
      <p className="text-xs text-slate-400">
        {isMonthOpen
          ? `O limite vale para ${monthTitle} e para os próximos meses.`
          : 'Este mês está fechado: o limite vale só para os próximos meses.'}
      </p>
      {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
    </DialogForm>
  );
}

export function BudgetSuggestionDialog({
  open,
  onOpenChange,
  monthId,
  spaceId,
  isMonthOpen,
  monthTitle,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  monthId: string | null;
  spaceId: string;
  isMonthOpen: boolean;
  monthTitle: string;
}) {
  const { data, isPending, isError, refetch, dataUpdatedAt } = useBudgetSuggestions(monthId, spaceId, open);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-center gap-2 sm:justify-start">
            <Sparkles className="h-5 w-5 text-amber-500" /> Sugestão de orçamento
          </DialogTitle>
          <DialogDescription>
            {data && data.monthsAnalyzed.length > 0
              ? `Calculada com os gastos de ${data.monthsAnalyzed.map((m) => m.label).join(', ')}. Revise e aceite só o que fizer sentido.`
              : 'Revise e aceite só o que fizer sentido.'}
          </DialogDescription>
        </DialogHeader>

        {isPending ? (
          <div className="flex h-40 items-center justify-center">
            <Loader2 className="h-6 w-6 animate-spin text-brand-500" />
          </div>
        ) : isError || !data ? (
          <div className="space-y-3 py-6 text-center">
            <p className="text-sm text-slate-600 dark:text-slate-300">Não consegui calcular a sugestão agora.</p>
            <Button variant="outline" onClick={() => void refetch()}>
              Tentar de novo
            </Button>
          </div>
        ) : data.items.length === 0 ? (
          <div className="space-y-2 py-8 text-center">
            <p className="text-sm font-semibold text-slate-900 dark:text-white">Ainda não há dados para sugerir</p>
            <p className="mx-auto max-w-sm text-sm text-slate-500 dark:text-slate-400">
              A sugestão usa os gastos dos meses já fechados. Quando você fechar o primeiro mês, ela aparece aqui. Enquanto isso, defina os limites na mão em cada categoria.
            </p>
            <Button variant="outline" className="mt-2" onClick={() => onOpenChange(false)}>
              Entendi
            </Button>
          </div>
        ) : (
          <SuggestionForm
            key={dataUpdatedAt}
            data={data}
            monthId={monthId}
            isMonthOpen={isMonthOpen}
            monthTitle={monthTitle}
            onDone={() => onOpenChange(false)}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
