/** Sugestão de categoria, forma de pagamento e conta a partir do nome do lançamento (GET /entry-suggestions). */

export type EntrySuggestionType = 'expense' | 'fixed' | 'installment' | 'subscription' | 'income';
export type EntrySuggestionField = 'category' | 'paymentMethod' | 'account';
export type EntrySuggestionSource = 'history' | 'keyword' | 'ai';

export type EntrySuggestion = {
  categoryId: string | null;
  paymentMethodId: string | null;
  bankAccountId: string | null;
  confidence: number;
  source: EntrySuggestionSource | null;
  fieldSources: Partial<Record<'categoryId' | 'paymentMethodId' | 'bankAccountId', EntrySuggestionSource>>;
  fieldConfidence: Partial<Record<'categoryId' | 'paymentMethodId' | 'bankAccountId', number>>;
};

/** Abaixo disto o campo não é preenchido sozinho. */
export const MIN_APPLY_CONFIDENCE = 0.5;
export const SUGGEST_DEBOUNCE_MS = 400;
export const MIN_SUGGEST_NAME_LENGTH = 3;

const KEY: Record<EntrySuggestionField, 'categoryId' | 'paymentMethodId' | 'bankAccountId'> = {
  category: 'categoryId',
  paymentMethod: 'paymentMethodId',
  account: 'bankAccountId',
};

export type SuggestionChange = { field: EntrySuggestionField; value: string | null };

/**
 * Decide o que mexer no formulário: preenche o que veio sugerido (e é válido) e ainda não foi tocado;
 * devolve ao valor inicial o que foi sugerido antes e agora não vem mais (o nome mudou). Campo que o usuário
 * mexeu (`touched`) nunca é alterado.
 */
export function planSuggestion({
  suggestion,
  fields,
  touched,
  current,
  appliedBefore,
  initial,
  isValid,
}: {
  suggestion: EntrySuggestion | null;
  fields: EntrySuggestionField[];
  touched: ReadonlySet<EntrySuggestionField>;
  current: Partial<Record<EntrySuggestionField, string | null | undefined>>;
  appliedBefore: ReadonlySet<EntrySuggestionField>;
  initial: Partial<Record<EntrySuggestionField, string | null | undefined>>;
  isValid: (field: EntrySuggestionField, value: string) => boolean;
}): SuggestionChange[] {
  const changes: SuggestionChange[] = [];
  for (const field of fields) {
    if (touched.has(field)) continue;
    const key = KEY[field];
    const value = suggestion?.[key] ?? null;
    const confidence = suggestion?.fieldConfidence?.[key] ?? 0;
    const usable = value && confidence >= MIN_APPLY_CONFIDENCE && isValid(field, value);
    if (usable) {
      if (current[field] !== value) changes.push({ field, value });
    } else if (appliedBefore.has(field)) {
      changes.push({ field, value: initial[field] ?? null });
    }
  }
  return changes;
}
