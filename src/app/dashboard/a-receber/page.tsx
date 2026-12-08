'use client';

import { useState } from 'react';
import { Check, ClipboardCopy, Undo2, Users } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ListRowsSkeleton } from '@/components/layout/page-skeletons';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogForm, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ApiError } from '@/lib/api';
import { useBankAccounts } from '@/hooks/use-bank-accounts';
import { useReceivables, useReceive, useUndoReceipt } from '@/hooks/use-receivables';
import { RECEIVABLE_TONE, collectionMessage, receivableDateLabel } from '@/lib/receivables';
import { cn, formatCurrency } from '@/lib/utils';
import type { ReceivableItem, ReceivablePerson } from '@/types';

type Filter = 'open' | 'received' | 'all';
const FILTERS: Array<{ value: Filter; label: string }> = [
  { value: 'open', label: 'Em aberto' },
  { value: 'received', label: 'Recebidas' },
  { value: 'all', label: 'Todas' },
];

function Stat({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className={cn('truncate text-base font-bold tracking-tight tabular-nums', className)}>{value}</p>
    </div>
  );
}

function Bar({ percent, className }: { percent: number; className: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-slate-100 dark:bg-white/10">
      <div className={cn('h-full rounded-full', className)} style={{ width: `${Math.max(0, Math.min(100, percent))}%` }} />
    </div>
  );
}

async function copyText(text: string) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

function PersonCard({ person, items }: { person: ReceivablePerson; items: ReceivableItem[] }) {
  const [copied, setCopied] = useState(false);
  const status = person.open <= 0.009 ? 'received' : person.received > 0 ? 'partial' : 'open';
  const tone = RECEIVABLE_TONE[status];
  const percent = person.charged > 0 ? (person.received / person.charged) * 100 : 0;
  const mine = items.filter((item) => item.personName.toLowerCase() === person.personName.toLowerCase());
  return (
    <Card className={cn('space-y-3 p-4', tone.border)}>
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{person.personName}</p>
          <span className={cn('mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-semibold', tone.chip)}>
            {status === 'received' ? 'Tudo recebido' : `${person.openCount} em aberto`}
          </span>
        </div>
        <Stat label="Em aberto" value={formatCurrency(person.open)} className={tone.text} />
      </div>
      <Bar percent={percent} className="bg-brand-green-500" />
      <div className="grid grid-cols-2 gap-2">
        <Stat label="Cobrado" value={formatCurrency(person.charged)} />
        <Stat label="Recebido" value={formatCurrency(person.received)} className="text-brand-green-700 dark:text-brand-green-400" />
      </div>
      {person.open > 0.009 && (
        <Button
          variant="outline"
          size="sm"
          className="w-full"
          onClick={async () => {
            if (await copyText(collectionMessage(person.personName, mine))) {
              setCopied(true);
              setTimeout(() => setCopied(false), 2000);
            }
          }}
        >
          {copied ? <Check className="h-4 w-4" /> : <ClipboardCopy className="h-4 w-4" />}
          {copied ? 'Copiado' : 'Copiar cobrança'}
        </Button>
      )}
    </Card>
  );
}

function ReceiveDialog({ item, onClose }: { item: ReceivableItem | null; onClose: () => void }) {
  const receive = useReceive();
  const { data: accounts } = useBankAccounts();
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState('');
  const [accountId, setAccountId] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [lastId, setLastId] = useState<string | null>(null);

  if (item && item.id !== lastId) {
    setLastId(item.id);
    setAmount(item.open);
    setDate('');
    setAccountId('');
    setError(null);
  }

  const submit = async () => {
    if (!item) return;
    setError(null);
    try {
      await receive.mutateAsync({
        id: item.id,
        amount,
        ...(date ? { receivedAt: date } : {}),
        ...(accountId ? { bankAccountId: accountId } : {}),
      });
      onClose();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível registrar o recebimento.');
    }
  };

  return (
    <Dialog open={item != null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Marcar como recebido</DialogTitle>
          <DialogDescription>{item ? `${item.personName} · ${item.expenseName}` : ''}</DialogDescription>
        </DialogHeader>
        {item && (
          <DialogForm
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
            footer={
              <Button type="submit" className="w-full" disabled={receive.isPending || amount <= 0 || amount > item.open + 0.009}>
                {receive.isPending ? 'Salvando…' : 'Registrar recebimento'}
              </Button>
            }
          >
            <div className="grid grid-cols-2 gap-3">
              <Stat label="Em aberto" value={formatCurrency(item.open)} className={RECEIVABLE_TONE.open.text} />
              <Stat label="Já recebido" value={formatCurrency(item.received)} />
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Quanto recebeu</Label>
                <button type="button" className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-300" onClick={() => setAmount(item.open)}>
                  Tudo
                </button>
              </div>
              <CurrencyInput value={amount} onChange={setAmount} aria-label="Quanto recebeu" />
            </div>
            <div className="space-y-2">
              <Label>Data (opcional)</Label>
              <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Conta que recebeu</Label>
              <select
                value={accountId}
                onChange={(event) => setAccountId(event.target.value)}
                className="flex h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-base md:h-10 md:text-sm dark:border-white/10 dark:bg-white/[0.05]"
              >
                <option value="">Mesma conta da despesa</option>
                {(accounts ?? []).map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </div>
            {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          </DialogForm>
        )}
      </DialogContent>
    </Dialog>
  );
}

function ItemRow({ item, onReceive }: { item: ReceivableItem; onReceive: () => void }) {
  const undo = useUndoReceipt();
  const tone = RECEIVABLE_TONE[item.status];
  const percent = item.amount > 0 ? (item.received / item.amount) * 100 : 0;
  return (
    <li className="space-y-2.5 p-3.5 sm:p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold">{item.expenseName}</p>
          <div className="mt-1 flex flex-wrap items-center gap-1.5">
            <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-semibold', tone.chip)}>{tone.label}</span>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-white/10 dark:text-slate-300">
              {item.personName}
            </span>
            <span className="text-[11px] text-slate-400">{receivableDateLabel(item)}</span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-4 text-right">
          <Stat label="Valor" value={formatCurrency(item.amount)} />
          <Stat label="Recebido" value={formatCurrency(item.received)} className="text-brand-green-700 dark:text-brand-green-400" />
          <Stat label="Em aberto" value={formatCurrency(item.open)} className={item.open > 0.009 ? tone.text : undefined} />
        </div>
      </div>
      <Bar percent={percent} className={item.status === 'received' ? 'bg-brand-green-500' : tone.bar} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <ul className="flex flex-wrap gap-1.5">
          {item.payments.map((payment) => (
            <li key={payment.id} className="flex items-center gap-1 rounded-full bg-slate-100 py-0.5 pl-2 pr-1 text-[11px] text-slate-600 dark:bg-white/10 dark:text-slate-300">
              {formatCurrency(payment.amount)} · {payment.receivedAt.split('-').reverse().join('/')}
              <button
                type="button"
                aria-label="Desfazer recebimento"
                disabled={undo.isPending}
                className="rounded-full p-0.5 hover:bg-slate-200 dark:hover:bg-white/20"
                onClick={() => undo.mutate(payment.id)}
              >
                <Undo2 className="h-3 w-3" />
              </button>
            </li>
          ))}
        </ul>
        {item.open > 0.009 && (
          <Button size="sm" onClick={onReceive}>
            Marcar como recebido
          </Button>
        )}
      </div>
    </li>
  );
}

export default function AReceberPage() {
  const { data, isLoading } = useReceivables();
  const [filter, setFilter] = useState<Filter>('open');
  const [receiving, setReceiving] = useState<ReceivableItem | null>(null);

  const items = (data?.items ?? []).filter((item) => (filter === 'all' ? true : filter === 'open' ? item.open > 0.009 : item.open <= 0.009));
  const people = (data?.people ?? []).filter((person) => filter === 'received' || person.open > 0.009 || filter === 'all');
  const percentReceived = data && data.totalCharged > 0 ? (data.totalReceived / data.totalCharged) * 100 : 0;

  return (
    <div className="space-y-6">
      <PageHeader title="A receber" description="Quem te deve e o que já voltou para o seu saldo." />
      {isLoading && <ListRowsSkeleton rows={4} />}
      {data && data.items.length === 0 && (
        <Card className="flex flex-col items-center gap-2 p-8 text-center">
          <Users className="h-6 w-6 text-slate-400" />
          <p className="text-sm font-medium">Nada a receber</p>
          <p className="text-xs text-slate-400">Ao lançar uma despesa, ligue “Cobrar de alguém”.</p>
        </Card>
      )}
      {data && data.items.length > 0 && (
        <>
          <Card className={cn('space-y-3 p-4 sm:p-5', data.totalOpen > 0.009 ? RECEIVABLE_TONE.open.border : RECEIVABLE_TONE.received.border)}>
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              <Stat label="Total a receber" value={formatCurrency(data.totalOpen)} className={cn('text-2xl', data.totalOpen > 0.009 ? RECEIVABLE_TONE.open.text : RECEIVABLE_TONE.received.text)} />
              <Stat label="Já recebido" value={formatCurrency(data.totalReceived)} className="text-brand-green-700 dark:text-brand-green-400" />
              <Stat label="Pessoas em aberto" value={data.people.filter((person) => person.open > 0.009).length} />
              <Stat label="Cobranças abertas" value={data.openCount} />
            </div>
            <Bar percent={percentReceived} className="bg-brand-green-500" />
          </Card>

          <div className="flex gap-1.5">
            {FILTERS.map((option) => (
              <button
                key={option.value}
                type="button"
                onClick={() => setFilter(option.value)}
                className={cn(
                  'rounded-full px-3 py-1 text-xs font-semibold transition-colors',
                  filter === option.value
                    ? 'bg-brand-600 text-white'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-white/10 dark:text-slate-300',
                )}
              >
                {option.label}
              </button>
            ))}
          </div>

          {people.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-semibold text-slate-500">Por pessoa</h2>
              <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {people.map((person) => (
                  <PersonCard key={person.personName.toLowerCase()} person={person} items={data.items} />
                ))}
              </div>
            </section>
          )}

          <section className="space-y-2">
            <h2 className="text-sm font-semibold text-slate-500">Cobranças</h2>
            {items.length === 0 ? (
              <p className="text-sm text-slate-400">Nenhuma cobrança neste filtro.</p>
            ) : (
              <Card className="overflow-hidden">
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {items.map((item) => (
                    <ItemRow key={item.id} item={item} onReceive={() => setReceiving(item)} />
                  ))}
                </ul>
              </Card>
            )}
          </section>
        </>
      )}
      <ReceiveDialog item={receiving} onClose={() => setReceiving(null)} />
    </div>
  );
}
