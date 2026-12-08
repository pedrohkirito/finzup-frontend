'use client';

import { useState } from 'react';
import { Trash2, Undo2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Dialog, DialogContent, DialogDescription, DialogForm, DialogHeader, DialogTitle, dialogBleedClassName } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { ApiError } from '@/lib/api';
import { useBankAccounts } from '@/hooks/use-bank-accounts';
import { useDeletePocket, useCreatePocket, useMovePocket, usePocketDetail, useUndoPocketMovement, useUpdatePocket } from '@/hooks/use-pockets';
import { DEFAULT_POCKET_COLOR, MOVEMENT_LABEL, POCKET_COLORS, POCKET_ICONS, brDateLabel } from '@/lib/pockets';
import { cn, formatCurrency } from '@/lib/utils';
import type { Pocket, PocketMovementKind } from '@/types';
import { PocketBar, PocketIcon } from '@/components/pockets/pocket-card';

const errorMessage = (err: unknown, fallback: string) => (err instanceof ApiError ? err.message : fallback);

/** Criar ou editar uma caixinha: nome, ícone, cor e meta opcional. */
export function PocketFormDialog({ open, pocket, onClose }: { open: boolean; pocket: Pocket | null; onClose: () => void }) {
  const create = useCreatePocket();
  const update = useUpdatePocket();
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('piggy');
  const [color, setColor] = useState<string>(DEFAULT_POCKET_COLOR);
  const [goal, setGoal] = useState(0);
  const [goalDate, setGoalDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [seed, setSeed] = useState<string | null>(null);

  const key = open ? (pocket?.id ?? 'new') : null;
  if (key !== seed) {
    setSeed(key);
    if (key) {
      setName(pocket?.name ?? '');
      setIcon(pocket?.icon ?? 'piggy');
      setColor(pocket?.color ?? DEFAULT_POCKET_COLOR);
      setGoal(pocket?.goalAmount ?? 0);
      setGoalDate(pocket?.goalDate ?? '');
      setError(null);
    }
  }

  const pending = create.isPending || update.isPending;
  const submit = async () => {
    setError(null);
    const body = { name: name.trim(), icon, color, goalAmount: goal > 0 ? goal : null, goalDate: goal > 0 && goalDate ? goalDate : null };
    try {
      if (pocket) await update.mutateAsync({ id: pocket.id, ...body });
      else await create.mutateAsync(body);
      onClose();
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível salvar a caixinha.'));
    }
  };

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{pocket ? 'Editar caixinha' : 'Nova caixinha'}</DialogTitle>
          <DialogDescription>Um pote dentro do seu saldo. Guardar não é gasto.</DialogDescription>
        </DialogHeader>
        <DialogForm
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
          footer={
            <Button type="submit" className="w-full" disabled={pending || !name.trim()}>
              {pending ? 'Salvando…' : pocket ? 'Salvar alterações' : 'Criar caixinha'}
            </Button>
          }
        >
          <div className="space-y-2">
            <Label htmlFor="pocket-name">Nome</Label>
            <Input id="pocket-name" value={name} maxLength={60} placeholder="Ex.: Viagem" onChange={(event) => setName(event.target.value)} />
          </div>
          <div className="space-y-2">
            <Label>Ícone</Label>
            <div className="grid grid-cols-5 gap-2">
              {Object.entries(POCKET_ICONS).map(([id, option]) => (
                <button
                  key={id}
                  type="button"
                  aria-label={option.label}
                  aria-pressed={icon === id}
                  onClick={() => setIcon(id)}
                  className={cn(
                    'flex h-11 cursor-pointer items-center justify-center rounded-lg border transition-colors',
                    icon === id ? 'border-transparent text-white' : 'border-slate-200 text-slate-500 hover:bg-slate-50 dark:border-white/10 dark:hover:bg-white/[0.06]',
                  )}
                  style={icon === id ? { backgroundColor: color } : undefined}
                >
                  <option.icon className="h-5 w-5" />
                </button>
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Cor</Label>
            <div className="flex flex-wrap gap-2">
              {POCKET_COLORS.map((option) => (
                <button
                  key={option}
                  type="button"
                  aria-label={`Cor ${option}`}
                  aria-pressed={color === option}
                  onClick={() => setColor(option)}
                  className={cn('h-8 w-8 cursor-pointer rounded-full ring-offset-2 ring-offset-white dark:ring-offset-slate-950', color === option && 'ring-2 ring-slate-900 dark:ring-white')}
                  style={{ backgroundColor: option }}
                />
              ))}
            </div>
          </div>
          <div className="space-y-2">
            <Label>Meta (opcional)</Label>
            <CurrencyInput value={goal} onChange={setGoal} aria-label="Meta" />
          </div>
          {goal > 0 && (
            <div className="space-y-2">
              <Label htmlFor="pocket-goal-date">Data da meta (opcional)</Label>
              <Input id="pocket-goal-date" type="date" value={goalDate} onChange={(event) => setGoalDate(event.target.value)} />
            </div>
          )}
          {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
        </DialogForm>
      </DialogContent>
    </Dialog>
  );
}

/** Guardar ou retirar dinheiro. Não é receita nem despesa. */
export function PocketMoveDialog({
  pocket,
  kind,
  onClose,
}: {
  pocket: Pocket | null;
  kind: 'deposit' | 'withdraw';
  onClose: () => void;
}) {
  const move = useMovePocket();
  const { data: accounts } = useBankAccounts();
  const [amount, setAmount] = useState(0);
  const [date, setDate] = useState('');
  const [accountId, setAccountId] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [seed, setSeed] = useState<string | null>(null);

  const key = pocket ? `${pocket.id}:${kind}` : null;
  if (key !== seed) {
    setSeed(key);
    setAmount(0);
    setDate('');
    setAccountId('');
    setNote('');
    setError(null);
  }

  const over = kind === 'withdraw' && pocket != null && amount > pocket.balance + 0.009;
  const submit = async () => {
    if (!pocket) return;
    setError(null);
    try {
      await move.mutateAsync({
        id: pocket.id,
        kind,
        amount,
        ...(date ? { date } : {}),
        ...(note.trim() ? { note: note.trim() } : {}),
        ...(accountId ? { bankAccountId: accountId } : {}),
      });
      onClose();
    } catch (err) {
      setError(errorMessage(err, 'Não foi possível registrar.'));
    }
  };

  return (
    <Dialog open={pocket != null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{kind === 'deposit' ? 'Guardar na caixinha' : 'Retirar da caixinha'}</DialogTitle>
          <DialogDescription>{pocket ? `${pocket.name} · guardado ${formatCurrency(pocket.balance)}` : ''}</DialogDescription>
        </DialogHeader>
        {pocket && (
          <DialogForm
            onSubmit={(event) => {
              event.preventDefault();
              void submit();
            }}
            footer={
              <Button type="submit" className="w-full" disabled={move.isPending || amount <= 0 || over}>
                {move.isPending ? 'Salvando…' : kind === 'deposit' ? 'Guardar' : 'Retirar'}
              </Button>
            }
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Valor</Label>
                {kind === 'withdraw' && (
                  <button type="button" className="text-xs font-medium text-brand-600 hover:underline dark:text-brand-300" onClick={() => setAmount(pocket.balance)}>
                    Tudo
                  </button>
                )}
              </div>
              <CurrencyInput value={amount} onChange={setAmount} aria-label="Valor" />
              {over && <p className="text-xs text-red-600 dark:text-red-400">Passa do que está guardado.</p>}
            </div>
            <div className="space-y-2">
              <Label>Data (opcional)</Label>
              <Input type="date" value={date} onChange={(event) => setDate(event.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>Conta (opcional)</Label>
              <select
                value={accountId}
                onChange={(event) => setAccountId(event.target.value)}
                className="flex h-11 w-full rounded-lg border border-slate-200 bg-white px-3 text-base md:h-10 md:text-sm dark:border-white/10 dark:bg-white/[0.05]"
              >
                <option value="">Sem conta específica</option>
                {(accounts ?? []).map((account) => (
                  <option key={account.id} value={account.id}>
                    {account.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-2">
              <Label>Anotação (opcional)</Label>
              <Input value={note} maxLength={120} onChange={(event) => setNote(event.target.value)} />
            </div>
            {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
          </DialogForm>
        )}
      </DialogContent>
    </Dialog>
  );
}

const MOVEMENT_TONE: Record<PocketMovementKind, { sign: string; text: string }> = {
  deposit: { sign: '+', text: 'text-brand-green-700 dark:text-brand-green-400' },
  withdraw: { sign: '−', text: 'text-amber-600 dark:text-amber-400' },
  spend: { sign: '−', text: 'text-orange-600 dark:text-orange-400' },
};

/** Detalhe da caixinha: progresso, histórico de movimentações, editar e excluir. */
export function PocketDetailDialog({
  pocketId,
  onClose,
  onEdit,
}: {
  pocketId: string | null;
  onClose: () => void;
  onEdit: (pocket: Pocket) => void;
}) {
  const { data, isLoading } = usePocketDetail(pocketId);
  const undo = useUndoPocketMovement();
  const remove = useDeletePocket();
  const [error, setError] = useState<string | null>(null);
  const color = data?.color ?? DEFAULT_POCKET_COLOR;

  const run = async (action: () => Promise<unknown>, fallback: string, done?: () => void) => {
    setError(null);
    try {
      await action();
      done?.();
    } catch (err) {
      setError(errorMessage(err, fallback));
    }
  };

  return (
    <Dialog open={pocketId != null} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <span className="icon-chip shrink-0" style={{ backgroundColor: `${color}22`, color }}>
              <PocketIcon name={data?.icon} className="h-4 w-4" />
            </span>
            <span className="truncate">{data?.name ?? 'Caixinha'}</span>
          </DialogTitle>
          <DialogDescription>{data ? `Guardado ${formatCurrency(data.balance)}` : ' '}</DialogDescription>
        </DialogHeader>
        {isLoading && <p className="text-sm text-slate-500">Carregando…</p>}
        {data && (
          <>
            {data.goal.percent != null && (
              <div className="space-y-1.5">
                <PocketBar percent={data.goal.percent} color={color} />
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {data.goal.reached ? 'Meta batida' : `${Math.round(data.goal.percent)}% de ${formatCurrency(data.goalAmount ?? 0)}`}
                </p>
              </div>
            )}
            <h3 className="text-sm font-semibold text-slate-500">Movimentações</h3>
            {data.movements.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-400">Nada guardado ainda.</p>
            ) : (
              <ScrollArea className={cn(dialogBleedClassName, 'max-h-[40vh] shrink-0')}>
                <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
                  {data.movements.map((movement) => {
                    const tone = MOVEMENT_TONE[movement.kind];
                    const detail = movement.kind === 'spend' ? movement.expense?.name : movement.note;
                    return (
                      <li key={movement.id} className="flex items-center gap-3 py-2.5">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-medium">{MOVEMENT_LABEL[movement.kind]}{detail ? ` · ${detail}` : ''}</p>
                          <p className="truncate text-xs text-slate-400">
                            {brDateLabel(movement.date)}
                            {movement.bankAccount ? ` · ${movement.bankAccount.name}` : ''}
                          </p>
                        </div>
                        <span className={cn('shrink-0 text-sm font-semibold tabular-nums', tone.text)}>
                          {tone.sign} {formatCurrency(movement.amount)}
                        </span>
                        {movement.kind !== 'spend' && (
                          <button
                            type="button"
                            aria-label="Desfazer movimentação"
                            disabled={undo.isPending}
                            className="shrink-0 cursor-pointer rounded-full p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-white/10"
                            onClick={() => void run(() => undo.mutateAsync(movement.id), 'Não foi possível desfazer.')}
                          >
                            <Undo2 className="h-4 w-4" />
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </ScrollArea>
            )}
            {error && <p className="text-sm text-red-600 dark:text-red-400">{error}</p>}
            <div className="grid grid-cols-2 gap-2">
              <Button variant="outline" onClick={() => onEdit(data)}>
                Editar
              </Button>
              <Button
                variant="outline"
                className="text-red-600 dark:text-red-400"
                disabled={remove.isPending}
                onClick={() => void run(() => remove.mutateAsync(data.id), 'Não foi possível excluir.', onClose)}
              >
                <Trash2 className="h-4 w-4" />
                Excluir
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
