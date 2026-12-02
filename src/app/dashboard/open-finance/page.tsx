'use client';

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import dynamic from 'next/dynamic';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Landmark, Loader2, RefreshCw, Unplug } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import { useAuth, useOpenFinance } from '@/hooks/use-auth';
import { useActiveSpaces } from '@/hooks/use-spaces';
import { useBankAccounts } from '@/hooks/use-bank-accounts';
import { Button } from '@/components/ui/button';
import { PageHeader } from '@/components/layout/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { PaymentMethod } from '@/types';
import type { PluggyConnectProps } from 'react-pluggy-connect';

const PluggyWidget = dynamic(
  () => import('@/components/open-finance/pluggy-widget').then((mod) => mod.PluggyWidget),
  { ssr: false },
);

type Account = {
  id: string;
  type: 'BANK' | 'CREDIT';
  name: string;
  numberMasked: string | null;
  balance: number;
  currencyCode: string;
  spaceId: string | null;
  bankAccountId: string | null;
  paymentMethodId: string | null;
  linked: boolean;
  reviewImportId: string | null;
  updatedAfterCommit: number;
  deletedAfterCommit: number;
};

type Item = {
  id: string;
  connectorName: string | null;
  status: string;
  errorCode: string | null;
  consentExpiresAt: string | null;
  lastSyncAt: string | null;
  accounts: Account[];
};

type ConnectSession = {
  accessToken: string;
  connectorIds: number[];
  products: PluggyConnectProps['products'];
};

type LinkChoice = { spaceId: string; mode: 'create' | 'existing'; targetId: string };

const STATUS_LABEL: Record<string, string> = {
  UPDATED: 'Atualizada',
  UPDATING: 'Atualizando',
  LOGIN_ERROR: 'Precisa autorizar de novo',
  WAITING_USER_INPUT: 'Aguardando você',
  WAITING_USER_ACTION: 'Aguardando você no banco',
  OUTDATED: 'Desatualizada',
};

function errorMessage(err: unknown) {
  return err instanceof ApiError ? err.message : 'Não foi possível concluir. Tente de novo.';
}

function formatWhen(value: string | null) {
  if (!value) return null;
  return new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short' }).format(new Date(value));
}

const PICK_TARGET = '__pick__';

function resolveLinkChoice(
  account: Account,
  saved: LinkChoice | undefined,
  spaces: Array<{ id: string; kind?: string }>,
  targets: Array<{ id: string }>,
): LinkChoice {
  if (saved) return saved;
  const spaceId = account.spaceId ?? spaces.find((space) => space.kind === 'personal')?.id ?? spaces[0]?.id ?? '';
  if (account.linked) {
    const targetId = (account.type === 'BANK' ? account.bankAccountId : account.paymentMethodId) ?? '';
    return { spaceId, mode: targetId ? 'existing' : 'create', targetId };
  }
  if (targets.length === 1) return { spaceId, mode: 'existing', targetId: targets[0].id };
  if (targets.length > 0) return { spaceId, mode: 'existing', targetId: '' };
  return { spaceId, mode: 'create', targetId: '' };
}

export default function OpenFinancePage() {
  const router = useRouter();
  const { isFetched } = useAuth();
  const openFinance = useOpenFinance();
  const queryClient = useQueryClient();
  const { spaces } = useActiveSpaces();
  const { data: bankAccounts } = useBankAccounts();
  const { data: paymentMethods } = useQuery({
    queryKey: ['payment-methods'],
    queryFn: () => api.get<PaymentMethod[]>('/payment-methods'),
    enabled: openFinance,
  });
  const items = useQuery({
    queryKey: ['open-finance-items'],
    queryFn: () => api.get<Item[]>('/open-finance/items'),
    enabled: openFinance,
    retry: false,
  });
  const [session, setSession] = useState<ConnectSession | null>(null);
  const [choices, setChoices] = useState<Record<string, LinkChoice>>({});
  const [since, setSince] = useState<Record<string, string>>({});
  const [picked, setPicked] = useState<Record<string, string[]>>({});
  const [message, setMessage] = useState<string | null>(null);
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(new Date());

  const connect = useMutation({
    mutationFn: () => api.post<ConnectSession>('/open-finance/connect-token'),
    onSuccess: (data) => {
      setMessage(null);
      setSession(data);
    },
    onError: (err) => setMessage(errorMessage(err)),
  });

  const register = useMutation({
    mutationFn: (pluggyItemId: string) => api.post<Item>('/open-finance/items', { pluggyItemId }),
    onSuccess: async () => {
      setSession(null);
      await queryClient.invalidateQueries({ queryKey: ['open-finance-items'] });
    },
    onError: (err) => setMessage(errorMessage(err)),
  });

  const link = useMutation({
    mutationFn: (input: { itemId: string; accounts: Array<Record<string, unknown>> }) =>
      api.post<Item>(`/open-finance/items/${input.itemId}/link`, { accounts: input.accounts }),
    onSuccess: async () => {
      setMessage(null);
      await queryClient.invalidateQueries({ queryKey: ['open-finance-items'] });
      await queryClient.invalidateQueries({ queryKey: ['bank-accounts'] });
      await queryClient.invalidateQueries({ queryKey: ['payment-methods'] });
      await queryClient.invalidateQueries({ queryKey: ['open-finance-holdings'] });
    },
    onError: (err) => setMessage(errorMessage(err)),
  });

  const importSince = useMutation({
    mutationFn: (input: { itemId: string; from: string; accountIds: string[] }) =>
      api.post<Item>(`/open-finance/items/${input.itemId}/transactions`, { from: input.from, accountIds: input.accountIds }),
    onSuccess: async () => {
      setMessage(null);
      await queryClient.invalidateQueries({ queryKey: ['open-finance-items'] });
      await queryClient.invalidateQueries({ queryKey: ['statement-imports'] });
    },
    onError: (err) => setMessage(errorMessage(err)),
  });

  const refresh = useMutation({
    mutationFn: (id: string) => api.post<Item>(`/open-finance/items/${id}/refresh`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['open-finance-items'] });
    },
    onError: (err) => setMessage(errorMessage(err)),
  });

  const disconnect = useMutation({
    mutationFn: (id: string) => api.delete(`/open-finance/items/${id}`),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['open-finance-items'] });
      await queryClient.invalidateQueries({ queryKey: ['open-finance-holdings'] });
    },
    onError: (err) => setMessage(errorMessage(err)),
  });

  const configuredError = items.error instanceof ApiError && items.error.code === 'PLUGGY_NOT_CONFIGURED';

  const linkMaps = useMemo(() => {
    const bankByFinzupId = new Map<string, string>();
    const cardByFinzupId = new Map<string, string>();
    for (const item of items.data ?? []) {
      for (const account of item.accounts) {
        if (account.bankAccountId) bankByFinzupId.set(account.bankAccountId, account.id);
        if (account.paymentMethodId) cardByFinzupId.set(account.paymentMethodId, account.id);
      }
    }
    return { bankByFinzupId, cardByFinzupId };
  }, [items.data]);

  const banksFor = (account: Account) =>
    (bankAccounts ?? []).filter((bank) => {
      const owner = linkMaps.bankByFinzupId.get(bank.id);
      return !owner || owner === account.id;
    });

  const cardsFor = (account: Account) =>
    (paymentMethods ?? []).filter((method) => method.type === 'credit').filter((card) => {
      const owner = linkMaps.cardByFinzupId.get(card.id);
      return !owner || owner === account.id;
    });

  useEffect(() => {
    if (isFetched && !openFinance) router.replace('/dashboard');
  }, [isFetched, openFinance, router]);

  const selectedIds = (item: Item) => picked[item.id] ?? item.accounts.map((account) => account.id);

  const toggleAccount = (item: Item, accountId: string) => {
    const current = selectedIds(item);
    const next = current.includes(accountId) ? current.filter((id) => id !== accountId) : [...current, accountId];
    setPicked((currentPicked) => ({ ...currentPicked, [item.id]: next }));
  };

  const submitLink = (item: Item) => {
    const built = item.accounts.map((account) => {
      const targets = account.type === 'CREDIT' ? cardsFor(account) : banksFor(account);
      const choice = resolveLinkChoice(account, choices[account.id], spaces, targets);
      if (choice.mode === 'existing' && !choice.targetId) return null;
      if (!choice.spaceId) return null;
      return {
        id: account.id,
        spaceId: choice.spaceId,
        create: choice.mode === 'create',
        ...(account.type === 'BANK' && choice.mode === 'existing' ? { bankAccountId: choice.targetId } : {}),
        ...(account.type === 'CREDIT' && choice.mode === 'existing' ? { paymentMethodId: choice.targetId } : {}),
      };
    });
    if (built.some((row) => !row)) {
      setMessage('Em cada conexão, escolha a conta ou o cartão da Finzup ou peça para criar um novo.');
      return;
    }
    link.mutate({ itemId: item.id, accounts: built as Array<Record<string, unknown>> });
  };

  if (!openFinance) return null;

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <PageHeader
        title="Open Finance"
        description={
          <details>
            <summary className="cursor-pointer">Como funciona</summary>
            <p className="mt-2">
              A Finzup só lê saldos, transações, faturas e investimentos. Nada é pago nem transferido. Se as contas já estão no Meu Pluggy, escolha o conector MeuPluggy no widget e repita para cada banco. As compras confirmadas caem na{' '}
              <Link href="/dashboard/importar" className="text-brand-700 underline dark:text-brand-300">
                conferência de extratos
              </Link>
              .
            </p>
          </details>
        }
      />

      {configuredError ? (
        <Card>
          <CardContent className="py-6 text-sm text-slate-500">O Open Finance ainda não está ligado neste ambiente.</CardContent>
        </Card>
      ) : (
        <>
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => connect.mutate()} disabled={connect.isPending || !!session}>
              {connect.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Landmark className="h-4 w-4" />}
              Conectar banco
            </Button>
          </div>
          {message && <p className="text-sm text-red-500">{message}</p>}
          {session && (
            <PluggyWidget
              connectToken={session.accessToken}
              connectorIds={session.connectorIds}
              products={session.products}
              onSuccess={(itemId) => register.mutate(itemId)}
              onClose={() => setSession(null)}
            />
          )}

          {items.isLoading ? (
            <div className="flex h-24 items-center justify-center">
              <Loader2 className="h-6 w-6 animate-spin text-slate-400" />
            </div>
          ) : (
            <ul className="space-y-4">
              {(items.data ?? []).map((item) => {
                const pending = item.accounts.filter((account) => !account.linked);
                return (
                  <li key={item.id}>
                    <Card>
                      <CardHeader className="pb-2">
                        <CardTitle className="flex items-center justify-between gap-3 text-base">
                          <span className="flex min-w-0 items-center gap-2.5">
                            <span className="icon-chip bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
                              <Landmark className="h-4 w-4" aria-hidden />
                            </span>
                            <span className="truncate">{item.connectorName || 'Banco'}</span>
                          </span>
                          <span className="text-xs font-normal text-slate-400">{STATUS_LABEL[item.status] ?? item.status}</span>
                        </CardTitle>
                        <p className="text-xs text-slate-400">
                          {item.lastSyncAt ? `Sincronizado em ${formatWhen(item.lastSyncAt)}` : 'Ainda sem sincronização'}
                          {item.consentExpiresAt ? ` · consentimento até ${formatWhen(item.consentExpiresAt)}` : ''}
                        </p>
                        {item.errorCode && <p className="text-xs text-amber-600">O banco pediu uma nova autorização ({item.errorCode}).</p>}
                      </CardHeader>
                      <CardContent className="space-y-4">
                        <ul className="space-y-2">
                          {item.accounts.map((account) => (
                            <li key={account.id} className="rounded-xl border border-slate-100 px-3 py-2 text-sm dark:border-white/[0.06]">
                              <div className="flex items-center justify-between gap-3">
                                <div className="min-w-0">
                                  <p className="truncate font-medium">{account.name}</p>
                                  <p className="text-xs text-slate-400">
                                    {account.type === 'CREDIT' ? 'Cartão' : 'Conta'}
                                    {account.numberMasked ? ` · ${account.numberMasked}` : ''}
                                    {account.linked ? '' : ' · falta ligar à Finzup'}
                                  </p>
                                </div>
                                <p className="shrink-0 tabular-nums">{formatCurrency(account.balance)}</p>
                              </div>
                              {(account.updatedAfterCommit > 0 || account.deletedAfterCommit > 0) && (
                                <p className="mt-1 text-xs text-amber-600">
                                  {account.updatedAfterCommit > 0 ? `${account.updatedAfterCommit} lançamento(s) mudaram depois de confirmados. ` : ''}
                                  {account.deletedAfterCommit > 0 ? `${account.deletedAfterCommit} sumiram no banco depois de confirmados.` : ''}
                                  O lançamento na Finzup foi mantido.
                                </p>
                              )}
                              {account.reviewImportId && (
                                <Link
                                  href={`/dashboard/importar?import=${account.reviewImportId}`}
                                  className="mt-1 inline-block text-xs text-brand-600 underline dark:text-brand-400"
                                >
                                  Revisar movimentos
                                </Link>
                              )}
                              <AccountLinkFields
                                account={account}
                                spaces={spaces.map((space) => ({ id: space.id, name: space.name }))}
                                targets={
                                  account.type === 'CREDIT'
                                    ? cardsFor(account).map((card) => ({ id: card.id, name: card.name }))
                                    : banksFor(account).map((bank) => ({ id: bank.id, name: bank.name }))
                                }
                                value={resolveLinkChoice(
                                  account,
                                  choices[account.id],
                                  spaces,
                                  account.type === 'CREDIT' ? cardsFor(account) : banksFor(account),
                                )}
                                onChange={(value) => setChoices((current) => ({ ...current, [account.id]: value }))}
                              />
                            </li>
                          ))}
                        </ul>
                        <div className="space-y-3 border-t border-slate-100 pt-3 dark:border-white/[0.06]">
                          <p className="text-xs text-slate-400">Busca só os movimentos das contas marcadas, a partir da data. Conferência descartada volta para revisão.</p>
                          <div className="flex flex-wrap gap-x-4 gap-y-2">
                            {item.accounts.map((account) => (
                              <label key={account.id} className="flex items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                                <Checkbox
                                  checked={selectedIds(item).includes(account.id)}
                                  onCheckedChange={() => toggleAccount(item, account.id)}
                                  aria-label={`Incluir ${account.name}`}
                                />
                                {account.name}
                              </label>
                            ))}
                          </div>
                          <div className="flex flex-wrap items-end gap-2">
                            <SinceField
                              id={`since-${item.id}`}
                              value={since[item.id] ?? ''}
                              max={today}
                              onChange={(value) => setSince((current) => ({ ...current, [item.id]: value }))}
                            />
                            <Button
                              variant="outline"
                              onClick={() => {
                                const from = since[item.id];
                                if (!from) return;
                                importSince.mutate({ itemId: item.id, from, accountIds: selectedIds(item) });
                              }}
                              disabled={!since[item.id] || selectedIds(item).length === 0 || importSince.isPending}
                            >
                              {importSince.isPending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                              Buscar movimentos
                            </Button>
                          </div>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          {item.accounts.length > 0 && (
                            <Button size="sm" onClick={() => submitLink(item)} disabled={link.isPending}>
                              {pending.length > 0 ? 'Ligar contas' : 'Salvar vínculos'}
                            </Button>
                          )}
                          <Button size="sm" variant="outline" onClick={() => refresh.mutate(item.id)} disabled={refresh.isPending}>
                            <RefreshCw className="h-4 w-4" /> Atualizar
                          </Button>
                          <Button size="sm" variant="ghost" onClick={() => disconnect.mutate(item.id)} disabled={disconnect.isPending}>
                            <Unplug className="h-4 w-4" /> Desconectar
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  </li>
                );
              })}
            </ul>
          )}
          {items.data && items.data.length === 0 && (
            <p className="text-sm text-slate-500">Nenhum banco conectado. No widget, escolha o banco ou o conector MeuPluggy.</p>
          )}
        </>
      )}
    </div>
  );
}

function SinceField({ id, value, max, onChange }: { id: string; value: string; max: string; onChange: (value: string) => void }) {
  const label = value
    ? new Intl.DateTimeFormat('pt-BR', { timeZone: 'UTC' }).format(new Date(`${value}T00:00:00Z`))
    : 'Escolha a data';
  return (
    <div className="space-y-1">
      <Label htmlFor={id}>A partir de</Label>
      <div className="relative h-10 w-44">
        <input
          id={id}
          type="date"
          value={value}
          max={max}
          onChange={(event) => onChange(event.target.value)}
          onClick={(event) => {
            const input = event.currentTarget;
            if (typeof input.showPicker !== 'function') return;
            try {
              input.showPicker();
            } catch {
              input.focus();
            }
          }}
          aria-label="A partir de"
          className="peer absolute inset-0 z-10 h-full w-full cursor-pointer text-base opacity-0 [&::-webkit-calendar-picker-indicator]:absolute [&::-webkit-calendar-picker-indicator]:inset-0 [&::-webkit-calendar-picker-indicator]:h-full [&::-webkit-calendar-picker-indicator]:w-full [&::-webkit-calendar-picker-indicator]:cursor-pointer"
        />
        <div className="pointer-events-none flex h-10 items-center justify-between rounded-lg border border-slate-200 bg-white px-3 text-sm peer-focus-visible:ring-2 peer-focus-visible:ring-emerald-500 dark:border-white/10 dark:bg-white/[0.05] dark:backdrop-blur-md dark:peer-focus-visible:ring-emerald-400/70">
          <span className={value ? 'text-slate-900 dark:text-white' : 'text-slate-400'}>{label}</span>
          <Calendar className="h-4 w-4 text-slate-400" aria-hidden />
        </div>
      </div>
    </div>
  );
}

function AccountLinkFields({
  account,
  spaces,
  targets,
  value,
  onChange,
}: {
  account: Account;
  spaces: Array<{ id: string; name: string }>;
  targets: Array<{ id: string; name: string }>;
  value: LinkChoice;
  onChange: (value: LinkChoice) => void;
}) {
  const selectValue = value.mode === 'create' ? 'create' : value.targetId || PICK_TARGET;
  return (
    <div className="mt-3 grid gap-2 sm:grid-cols-2">
      <div className="space-y-1">
        <Label>Espaço</Label>
        <Select value={value.spaceId} onValueChange={(spaceId) => onChange({ ...value, spaceId })}>
          <SelectTrigger>
            <SelectValue placeholder="Espaço" />
          </SelectTrigger>
          <SelectContent>
            {spaces.map((space) => (
              <SelectItem key={space.id} value={space.id}>
                {space.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>
      <div className="space-y-1">
        <Label>{account.type === 'CREDIT' ? 'Cartão na Finzup' : 'Conta na Finzup'}</Label>
        <Select
          value={selectValue}
          onValueChange={(next) => {
            if (next === PICK_TARGET) return;
            onChange(next === 'create' ? { ...value, mode: 'create', targetId: '' } : { ...value, mode: 'existing', targetId: next });
          }}
        >
          <SelectTrigger>
            <SelectValue placeholder={account.type === 'CREDIT' ? 'Escolha o cartão' : 'Escolha a conta'} />
          </SelectTrigger>
          <SelectContent>
            {targets.length > 0 && (
              <SelectItem value={PICK_TARGET} disabled>
                {account.type === 'CREDIT' ? 'Escolha um cartão cadastrado' : 'Escolha uma conta cadastrada'}
              </SelectItem>
            )}
            {targets.map((target) => (
              <SelectItem key={target.id} value={target.id}>
                {target.name}
              </SelectItem>
            ))}
            <SelectItem value="create">{account.type === 'CREDIT' ? 'Criar novo cartão' : 'Criar nova conta'}</SelectItem>
          </SelectContent>
        </Select>
      </div>
    </div>
  );
}
