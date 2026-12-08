'use client';

import { useState } from 'react';
import { Plus, Wallet } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ListRowsSkeleton } from '@/components/layout/page-skeletons';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { PocketCard } from '@/components/pockets/pocket-card';
import { PocketDetailDialog, PocketFormDialog, PocketMoveDialog } from '@/components/pockets/pocket-dialogs';
import { usePockets } from '@/hooks/use-pockets';
import { formatCurrency } from '@/lib/utils';
import type { Pocket } from '@/types';

function Stat({ label, value, className }: { label: string; value: React.ReactNode; className?: string }) {
  return (
    <div className="min-w-0">
      <p className="truncate text-[11px] font-medium uppercase tracking-wide text-slate-400">{label}</p>
      <p className={`truncate text-base font-bold tracking-tight tabular-nums ${className ?? ''}`}>{value}</p>
    </div>
  );
}

export default function CaixinhasPage() {
  const { data, isLoading } = usePockets();
  const [form, setForm] = useState<{ open: boolean; pocket: Pocket | null }>({ open: false, pocket: null });
  const [move, setMove] = useState<{ pocket: Pocket | null; kind: 'deposit' | 'withdraw' }>({ pocket: null, kind: 'deposit' });
  const [detailId, setDetailId] = useState<string | null>(null);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Caixinhas"
        description="Separe dinheiro para objetivos sem tirar do seu saldo."
        actions={
          <Button onClick={() => setForm({ open: true, pocket: null })}>
            <Plus className="h-4 w-4" />
            Nova caixinha
          </Button>
        }
      />
      {isLoading && <ListRowsSkeleton rows={3} />}
      {data && data.items.length === 0 && (
        <Card className="flex flex-col items-center gap-2 p-8 text-center">
          <Wallet className="h-6 w-6 text-slate-400" />
          <p className="text-sm font-medium">Nenhuma caixinha ainda</p>
          <p className="text-xs text-slate-400">Crie uma para Viagem, Presentes, Manutenção do carro…</p>
          <Button className="mt-2" onClick={() => setForm({ open: true, pocket: null })}>
            Criar caixinha
          </Button>
        </Card>
      )}
      {data && data.items.length > 0 && (
        <>
          <Card className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3 sm:p-5">
            <Stat label="Guardado" value={formatCurrency(data.summary.saved)} className="text-2xl text-brand-green-700 dark:text-brand-green-400" />
            <Stat label="Caixinhas" value={data.summary.count} />
            {data.summary.goalTotal > 0 && <Stat label="Metas somadas" value={formatCurrency(data.summary.goalTotal)} />}
          </Card>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {data.items.map((pocket) => (
              <PocketCard
                key={pocket.id}
                pocket={pocket}
                onOpen={() => setDetailId(pocket.id)}
                onDeposit={() => setMove({ pocket, kind: 'deposit' })}
                onWithdraw={() => setMove({ pocket, kind: 'withdraw' })}
              />
            ))}
          </div>
        </>
      )}
      <PocketFormDialog open={form.open} pocket={form.pocket} onClose={() => setForm({ open: false, pocket: null })} />
      <PocketMoveDialog pocket={move.pocket} kind={move.kind} onClose={() => setMove((current) => ({ ...current, pocket: null }))} />
      <PocketDetailDialog
        pocketId={detailId}
        onClose={() => setDetailId(null)}
        onEdit={(pocket) => {
          setDetailId(null);
          setForm({ open: true, pocket });
        }}
      />
    </div>
  );
}
