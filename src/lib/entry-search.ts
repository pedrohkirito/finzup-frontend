import { formatCurrencyPlain } from '@/lib/utils';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const AMOUNT_KEYS = new Set(['amount', 'defaultAmount', 'installmentAmount', 'totalAmount', 'earlyPaymentAmount']);

export function foldText(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
}

function pushText(out: string[], value: string) {
  const trimmed = value.trim();
  if (!trimmed || UUID.test(trimmed)) return;
  out.push(trimmed);
}

function pushAmount(out: string[], value: number) {
  if (!Number.isFinite(value)) return;
  pushText(out, formatCurrencyPlain(value));
  pushText(out, value.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  pushText(out, String(Math.trunc(value)));
}

function collect(value: unknown, out: string[], key: string | null, depth: number) {
  if (value == null || depth > 4) return;
  if (typeof value === 'number') {
    pushText(out, String(value));
    if (key && AMOUNT_KEYS.has(key)) pushAmount(out, value);
    return;
  }
  if (typeof value === 'string') {
    pushText(out, value);
    if (key === 'type' && value === 'credit') out.push('crédito', 'cartão');
    if (key === 'type' && value === 'debit') out.push('débito');
    if (key && AMOUNT_KEYS.has(key)) pushAmount(out, Number(value));
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collect(item, out, null, depth + 1);
    return;
  }
  if (typeof value === 'object') {
    for (const [childKey, nested] of Object.entries(value as Record<string, unknown>)) {
      if (
        childKey === 'id' ||
        childKey.endsWith('Id') ||
        childKey === 'createdAt' ||
        childKey === 'updatedAt' ||
        childKey === 'paidAt' ||
        childKey === 'archivedAt'
      ) {
        continue;
      }
      collect(nested, out, childKey, depth + 1);
    }
  }
}

export function entryMatchesQuery(entry: object, query: string, extra: Array<string | null | undefined> = []) {
  const tokens = foldText(query).split(/\s+/).filter(Boolean);
  if (!tokens.length) return true;

  const parts: string[] = [];
  collect(entry, parts, null, 0);
  for (const item of extra) if (item) pushText(parts, item);

  const day = 'day' in entry ? (entry as { day?: number | null }).day : undefined;
  if (day) parts.push(`dia ${day}`, `todo dia ${day}`);

  const scopes = ['scope', 'fromScope', 'toScope'].map((key) =>
    key in entry ? (entry as Record<string, unknown>)[key] : undefined,
  );
  if (scopes.includes('personal')) parts.push('pf', 'pessoal');
  if (scopes.includes('business')) parts.push('pj', 'empresa');

  const kind = 'kind' in entry ? (entry as { kind?: string }).kind : undefined;
  const kindLabel: Record<string, string> = {
    pro_labore: 'pró-labore',
    profit_distribution: 'distribuição de lucros',
    withdrawal: 'retirada',
    capital_contribution: 'aporte na empresa',
    between_accounts: 'entre contas',
  };
  if (kind && kindLabel[kind]) parts.push(kindLabel[kind]);

  if ('carryForward' in entry && (entry as { carryForward?: boolean }).carryForward) {
    parts.push('repete', 'todo mês');
  }

  const blob = foldText(parts.join(' '));
  return tokens.every((token) => blob.includes(token));
}
