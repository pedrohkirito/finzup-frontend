'use client';

import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { useWatch, type FieldValues, type UseFormReturn } from 'react-hook-form';
import { Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import {
  MIN_SUGGEST_NAME_LENGTH,
  SUGGEST_DEBOUNCE_MS,
  planSuggestion,
  type EntrySuggestion,
  type EntrySuggestionField,
  type EntrySuggestionType,
} from '@/lib/entry-suggestion';
import { useBankAccounts } from '@/hooks/use-bank-accounts';
import { useCategories } from '@/hooks/use-categories';
import { useEffectiveSpace } from '@/hooks/use-spaces';
import type { PaymentMethod } from '@/types';

type FieldNames = {
  /** Nome do campo da categoria no formulário (`budgetTemplateId` nas despesas, `categoryId` nas receitas). */
  category: string;
  /** Receitas não têm forma de pagamento. */
  paymentMethod?: string;
  account?: string;
};

const ALL: EntrySuggestionField[] = ['category', 'paymentMethod', 'account'];

/**
 * Preenche categoria, forma de pagamento e conta a partir do nome digitado (sugestão do servidor: histórico,
 * palavras-chave e IA). Só mexe no que o usuário ainda não escolheu, mostra um aviso discreto com "Desfazer"
 * e nunca bloqueia o formulário: se a sugestão falhar ou demorar, nada acontece.
 *
 * Renderize dentro do formulário de criação, logo abaixo do campo Nome (em edição, não renderize).
 */
export function EntrySuggestionSync({
  form,
  type,
  fields,
  methods = [],
  methodType,
  presets = {},
}: {
  form: UseFormReturn<any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  type: EntrySuggestionType;
  fields: FieldNames;
  methods?: PaymentMethod[];
  /** Parcelamentos só aceitam cartão de crédito. */
  methodType?: PaymentMethod['type'];
  /** Valores que o formulário preenche sozinho (ex.: conta padrão): não contam como escolha do usuário. */
  presets?: Partial<Record<EntrySuggestionField, string | null>>;
}) {
  const f = form as UseFormReturn<FieldValues>;
  const queryClient = useQueryClient();
  const names: Partial<Record<EntrySuggestionField, string>> = {
    category: fields.category,
    ...(fields.paymentMethod && { paymentMethod: fields.paymentMethod }),
    account: fields.account ?? 'bankAccountId',
  };
  const active = ALL.filter((k) => names[k]);

  const [name, formSpaceId, scope] = useWatch({ control: f.control, name: ['name', 'spaceId', 'scope'] }) as [string | undefined, string | undefined, string | undefined];
  const watched = useWatch({ control: f.control, name: active.map((k) => names[k]!) }) as unknown[];

  const space = useEffectiveSpace(formSpaceId);
  const { data: categories } = useCategories({ spaceId: space?.id, scope: space ? undefined : ((scope as 'personal' | 'business') ?? 'personal') });
  const { data: accounts } = useBankAccounts();

  const getValue = (k: EntrySuggestionField) => {
    const v = f.getValues(names[k]!);
    return typeof v === 'string' && v ? v : null;
  };

  const initial = useRef<Partial<Record<EntrySuggestionField, string | null>>>({});
  const seen = useRef<Partial<Record<EntrySuggestionField, string | null>>>({});
  const touched = useRef(new Set<EntrySuggestionField>());
  const applied = useRef(new Set<EntrySuggestionField>());
  const [shown, setShown] = useState<EntrySuggestionField[]>([]);
  const lastKey = useRef('');

  useEffect(() => {
    for (const k of active) {
      initial.current[k] = getValue(k);
      seen.current[k] = getValue(k);
    }
    // Só no mount: o que já estava no formulário conta como escolha do usuário (ver `touched` abaixo).
    for (const k of active) if (initial.current[k] && initial.current[k] !== presets[k]) touched.current.add(k);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // O que muda no formulário sem ter sido a sugestão é escolha do usuário.
  useEffect(() => {
    active.forEach((k, i) => {
      const value = typeof watched[i] === 'string' && watched[i] ? (watched[i] as string) : null;
      if (value !== (seen.current[k] ?? null)) {
        seen.current[k] = value;
        // Preenchimento automático (ex.: conta padrão) antes de o usuário mexer: vira o valor inicial, não escolha.
        if (!touched.current.has(k) && !applied.current.has(k) && value === (presets[k] ?? null)) {
          initial.current[k] = value;
          return;
        }
        touched.current.add(k);
        applied.current.delete(k);
        setShown((s) => s.filter((x) => x !== k));
      }
      seen.current[k] = value;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [watched.join('|')]);

  useEffect(() => {
    const trimmed = (name ?? '').trim();
    if (trimmed.length < MIN_SUGGEST_NAME_LENGTH) {
      // Nome apagado: o que foi sugerido para ele volta ao que estava antes.
      if (applied.current.size) {
        const changes = planSuggestion({
          suggestion: null,
          fields: active,
          touched: touched.current,
          current: {},
          appliedBefore: applied.current,
          initial: initial.current,
          isValid: () => true,
        });
        for (const c of changes) {
          seen.current[c.field] = c.value;
          f.setValue(names[c.field]!, c.value as never, { shouldDirty: true });
          applied.current.delete(c.field);
        }
        lastKey.current = '';
        setShown([...applied.current]);
      }
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const key = `${type}|${formSpaceId ?? ''}|${trimmed.toLowerCase()}`;
      let suggestion: EntrySuggestion | null = null;
      try {
        const qs = new URLSearchParams({ name: trimmed, type });
        if (formSpaceId) qs.set('spaceId', formSpaceId);
        suggestion = await queryClient.fetchQuery({
          queryKey: ['entry-suggestion', key],
          queryFn: () => api.get<EntrySuggestion>(`/entry-suggestions?${qs.toString()}`),
          staleTime: 15 * 60_000,
        });
      } catch {
        return; // sugestão é um extra: erro, limite ou lentidão não atrapalham o cadastro
      }
      if (cancelled || lastKey.current === key) return;
      lastKey.current = key;

      const current = Object.fromEntries(active.map((k) => [k, getValue(k)])) as Partial<Record<EntrySuggestionField, string | null>>;
      const changes = planSuggestion({
        suggestion,
        fields: active,
        touched: touched.current,
        current,
        appliedBefore: applied.current,
        initial: initial.current,
        isValid: (field, value) => {
          if (field === 'category') return !categories || categories.some((c) => c.id === value && !c.archived);
          if (field === 'paymentMethod') return methods.some((m) => m.id === value && (!methodType || m.type === methodType));
          return !accounts || accounts.some((a) => a.id === value);
        },
      });
      if (!changes.length) return;
      for (const c of changes) {
        // Marca antes de gravar para o efeito acima não tratar a sugestão como escolha do usuário.
        seen.current[c.field] = c.value;
        f.setValue(names[c.field]!, c.value as never, { shouldDirty: true });
        if (c.value && suggestion) applied.current.add(c.field);
        else applied.current.delete(c.field);
      }
      setShown([...applied.current]);
    }, SUGGEST_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, type, formSpaceId, categories, accounts, methods.length]);

  const undo = () => {
    for (const k of shown) {
      seen.current[k] = initial.current[k] ?? null;
      f.setValue(names[k]!, (initial.current[k] ?? null) as never, { shouldDirty: true });
      touched.current.add(k); // o usuário recusou: não sugerir de novo neste cadastro
    }
    applied.current.clear();
    setShown([]);
  };

  if (!shown.length) return null;
  const label = shown
    .map((k) => {
      const id = getValue(k);
      if (k === 'category') return categories?.find((c) => c.id === id)?.name;
      if (k === 'paymentMethod') return methods.find((m) => m.id === id)?.name;
      return accounts?.find((a) => a.id === id)?.name;
    })
    .filter(Boolean)
    .join(' · ');

  return (
    <p className="-mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-brand-600 dark:text-brand-300" aria-live="polite">
      <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden />
      <span>Sugerido{label ? `: ${label}` : ''}</span>
      <button
        type="button"
        onClick={undo}
        className="-my-2 inline-flex min-h-11 items-center px-1 text-slate-500 underline-offset-2 hover:underline md:min-h-0 md:my-0 dark:text-slate-400"
      >
        Desfazer
      </button>
    </p>
  );
}
