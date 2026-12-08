'use client';

import { useState } from 'react';
import { Landmark } from 'lucide-react';
import { api, ApiError } from '@/lib/api';
import { useCategories, useInvalidateCategories } from '@/hooks/use-categories';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { CurrencyInput } from '@/components/ui/currency-input';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import type { Space } from '@/types';

/** Obrigações recorrentes mais comuns de uma empresa. Dia e valor são estimativas: ajuste com o seu contador. */
export const TAX_PRESETS = [
  { name: 'DAS (Simples Nacional)', day: 20 },
  { name: 'INSS do pró-labore (GPS)', day: 20 },
  { name: 'ISS', day: 10 },
  { name: 'FGTS', day: 20 },
  { name: 'DARF (IRPJ/CSLL, PIS/Cofins)', day: 25 },
] as const;

const TAX_CATEGORY = 'Impostos';

type Row = { selected: boolean; amount: number; day: number };

export function TaxTemplatesDialog({
  space,
  existingNames,
  paymentMethodId,
  onCreated,
}: {
  space: Space;
  existingNames: string[];
  paymentMethodId?: string;
  onCreated: () => void;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rows, setRows] = useState<Record<string, Row>>(() =>
    Object.fromEntries(TAX_PRESETS.map((p) => [p.name, { selected: false, amount: 0, day: p.day }])),
  );
  const { data: categories } = useCategories({ spaceId: space.id });
  const invalidateCategories = useInvalidateCategories();
  const taken = new Set(existingNames.map((n) => n.trim().toLowerCase()));
  const chosen = TAX_PRESETS.filter((p) => rows[p.name].selected && !taken.has(p.name.toLowerCase()));

  const patch = (name: string, next: Partial<Row>) => setRows((prev) => ({ ...prev, [name]: { ...prev[name], ...next } }));

  const submit = async () => {
    setBusy(true);
    setError(null);
    try {
      // Categoria "Impostos" da empresa: reaproveita a que já existe.
      let categoryId = categories?.find((c) => c.kind === 'expense' && !c.archived && c.name.toLowerCase() === TAX_CATEGORY.toLowerCase())?.id;
      if (!categoryId) {
        const created = await api.post<{ id: string }>('/categories', { name: TAX_CATEGORY, kind: 'expense', spaceId: space.id });
        categoryId = created.id;
        invalidateCategories();
      }
      for (const preset of chosen) {
        const row = rows[preset.name];
        await api.post('/fixed-expense-templates', {
          name: preset.name,
          defaultAmount: row.amount,
          day: row.day,
          spaceId: space.id,
          budgetTemplateId: categoryId,
          ...(paymentMethodId ? { paymentMethodId } : {}),
        });
      }
      onCreated();
      setOpen(false);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Não foi possível criar os impostos.');
      onCreated();
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline">
          <Landmark className="h-4 w-4" /> Impostos da empresa
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Impostos da empresa</DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Escolha as obrigações que se repetem todo mês. Elas viram despesas fixas da {space.name}, com vencimento, e você
            marca como paga. Dia e valor são estimativas: confirme com o seu contador.
          </p>
          <ul className="space-y-2">
            {TAX_PRESETS.map((p) => {
              const row = rows[p.name];
              const already = taken.has(p.name.toLowerCase());
              return (
                <li key={p.name} className="rounded-lg border border-slate-100 p-3 dark:border-white/[0.06]">
                  <div className="flex items-center gap-2">
                    <Checkbox
                      id={`tax-${p.name}`}
                      checked={row.selected && !already}
                      disabled={already}
                      onCheckedChange={(v) => patch(p.name, { selected: !!v })}
                    />
                    <Label htmlFor={`tax-${p.name}`} className="flex-1 text-sm">
                      {p.name}
                    </Label>
                    {already && <span className="text-xs text-slate-400">já cadastrado</span>}
                  </div>
                  {row.selected && !already && (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <Label className="text-xs">Valor estimado</Label>
                        <CurrencyInput value={row.amount} onChange={(v) => patch(p.name, { amount: v })} />
                      </div>
                      <div className="space-y-1">
                        <Label className="text-xs">Dia do vencimento</Label>
                        <input
                          type="number"
                          min={1}
                          max={31}
                          value={row.day}
                          onChange={(e) => patch(p.name, { day: Math.min(31, Math.max(1, Number(e.target.value) || 1)) })}
                          className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-base md:text-sm dark:border-white/10 dark:bg-white/[0.05]"
                        />
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
          {error && <p className="text-sm text-red-500">{error}</p>}
          <Button className="w-full" disabled={busy || chosen.length === 0} onClick={submit}>
            {chosen.length === 0 ? 'Escolha ao menos um' : `Adicionar ${chosen.length} ${chosen.length === 1 ? 'imposto' : 'impostos'}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
