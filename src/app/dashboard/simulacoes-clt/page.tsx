'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, Save, Star, Trash2 } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { cn, formatCurrency } from '@/lib/utils';
import {
  CLT_KIND_LABEL,
  DEFAULT_CLT_INPUTS,
  draftsFromDefaults,
  previewClt,
  useDeleteCltSimulation,
  useSaveCltSimulation,
  useSavedCltSimulations,
  useSetCltDefault,
  type CltInputs,
  type CltKind,
  type CltResult,
  type SavedCltSimulation,
} from '@/lib/clt-simulations';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CltForm } from '@/components/clt/clt-form';
import { CltBreakdown } from '@/components/clt/clt-breakdown';
import { CltSavedListSkeleton } from '@/components/layout/page-skeletons';

const KINDS: CltKind[] = ['salary', 'vacation', 'thirteenth', 'plr', 'fgts'];
const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : 'Não deu certo. Tente de novo.');

export default function SimulacoesCltPage() {
  const [kind, setKind] = useState<CltKind>('salary');
  const [drafts, setDrafts] = useState<Record<CltKind, CltInputs>>(DEFAULT_CLT_INPUTS);
  const [salaryPrefill, setSalaryPrefill] = useState<Partial<Record<CltKind, number>>>({});
  const inputs = drafts[kind];
  const inputsKey = JSON.stringify(inputs);
  const [calc, setCalc] = useState<{ key: string; result: CltResult | null; error: string | null }>({ key: '', result: null, error: null });
  const calculating = calc.key !== inputsKey;
  const result = calc.result;
  const calcError = calculating ? null : calc.error;
  const [name, setName] = useState('');
  const [saveAsDefault, setSaveAsDefault] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const seq = useRef(0);
  const [hydrated, setHydrated] = useState(false);

  const saved = useSavedCltSimulations();
  const save = useSaveCltSimulation();
  const remove = useDeleteCltSimulation();
  const setDefault = useSetCltDefault();

  if (saved.data && !hydrated) {
    const applied = draftsFromDefaults(saved.data);
    setHydrated(true);
    setDrafts(applied.drafts);
    setSalaryPrefill(applied.salaryPrefill);
  }

  useEffect(() => {
    const id = ++seq.current;
    const t = setTimeout(() => {
      previewClt(JSON.parse(inputsKey) as CltInputs)
        .then((r) => {
          if (id === seq.current) setCalc({ key: inputsKey, result: r.result, error: null });
        })
        .catch((e) => {
          if (id === seq.current) setCalc((c) => ({ key: inputsKey, result: c.result, error: errMsg(e) }));
        });
    }, 350);
    return () => clearTimeout(t);
  }, [inputsKey]);

  const setInputs = (next: CltInputs) => {
    setSaveMsg(null);
    setDrafts((d) => ({ ...d, [kind]: next }));
  };

  const applySavedValues = (s: SavedCltSimulation) => {
    setKind(s.kind);
    setDrafts((d) => ({ ...d, [s.kind]: { ...DEFAULT_CLT_INPUTS[s.kind], ...s.inputs } }));
    setSalaryPrefill((p) => ({ ...p, [s.kind]: undefined }));
    setSaveMsg(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const onSave = () => {
    const finalName = name.trim() || `${CLT_KIND_LABEL[kind]} ${new Date().toLocaleDateString('pt-BR')}`;
    save.mutate(
      { name: finalName, inputs, isDefault: saveAsDefault },
      {
        onSuccess: () => {
          setName('');
          setSaveAsDefault(false);
          setSaveMsg(saveAsDefault ? 'Simulação salva e definida como padrão deste tipo.' : 'Simulação salva.');
        },
        onError: (e) => setSaveMsg(errMsg(e)),
      },
    );
  };

  const shownResult = result && result.kind === kind ? result : null;
  const prefillAmount = salaryPrefill[kind];
  const showSalaryPrefillHint =
    (kind === 'vacation' || kind === 'thirteenth' || kind === 'fgts') &&
    prefillAmount != null &&
    inputs.grossSalary === prefillAmount;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Simulações CLT"
        description="Calcule salário líquido, férias, 13º, PLR e a evolução do FGTS com as tabelas de 2026, e salve para comparar depois."
      />

      <Tabs value={kind} onValueChange={(v) => setKind(v as CltKind)}>
        <TabsList aria-label="Tipo de simulação">
          {KINDS.map((k) => (
            <TabsTrigger key={k} value={k}>
              {CLT_KIND_LABEL[k]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Dados</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            {showSalaryPrefillHint ? (
              <p className="rounded-lg bg-slate-50 px-3 py-2 text-xs leading-snug text-slate-600 dark:bg-white/[0.04] dark:text-slate-400">
                Salário pré-preenchido com o padrão de Salário líquido ({formatCurrency(prefillAmount)}). Você pode alterar.
              </p>
            ) : null}
            <CltForm value={inputs} onChange={setInputs} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <CardTitle className="text-base">Resultado</CardTitle>
            {calculating ? <Loader2 className="h-4 w-4 animate-spin text-slate-400" aria-label="Calculando" /> : null}
          </CardHeader>
          <CardContent className="space-y-4">
            {calcError ? <p className="text-sm text-rose-600 dark:text-rose-400">{calcError}</p> : null}
            {shownResult ? <CltBreakdown result={shownResult} /> : !calcError ? <p className="text-sm text-slate-500">Calculando…</p> : null}

            <div className="space-y-3 border-t border-slate-100 pt-4 dark:border-white/[0.06]">
              <div className="flex flex-col gap-2 sm:flex-row">
                <Input
                  aria-label="Nome da simulação"
                  placeholder={`Nome (ex.: ${CLT_KIND_LABEL[kind]} 2026)`}
                  maxLength={80}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <Button type="button" onClick={onSave} disabled={save.isPending || !!calcError || calculating} className="shrink-0">
                  {save.isPending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Save className="mr-2 h-4 w-4" />}
                  Salvar
                </Button>
              </div>
              <label className="flex min-h-11 cursor-pointer items-center gap-2 text-sm text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  className="h-5 w-5 shrink-0 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500"
                  checked={saveAsDefault}
                  onChange={(e) => setSaveAsDefault(e.target.checked)}
                />
                Usar como padrão deste tipo (pré-preenche na próxima vez)
              </label>
            </div>
            {saveMsg ? <p className="text-xs text-slate-500 dark:text-slate-400">{saveMsg}</p> : null}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Simulações salvas</CardTitle>
        </CardHeader>
        <CardContent>
          {saved.isLoading ? (
            <CltSavedListSkeleton />
          ) : !saved.data?.length ? (
            <p className="text-sm text-slate-500">Nenhuma simulação salva ainda. Depois de salvar, você pode marcá-la como padrão para pré-preencher os campos.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {saved.data.map((s) => (
                <li key={s.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">{s.name}</span>
                      {s.isDefault ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800 dark:bg-amber-500/15 dark:text-amber-200">
                          <Star className="h-3 w-3 fill-current" aria-hidden />
                          Padrão
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {CLT_KIND_LABEL[s.kind]} · {s.kind === 'fgts' ? 'saldo final' : 'líquido'} {formatCurrency(s.net)} · {new Date(s.createdAt).toLocaleDateString('pt-BR')}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={s.isDefault ? `Tirar ${s.name} do padrão` : `Definir ${s.name} como padrão de ${CLT_KIND_LABEL[s.kind]}`}
                      disabled={setDefault.isPending}
                      onClick={() => setDefault.mutate({ id: s.id, isDefault: !s.isDefault })}
                    >
                      <Star className={cn('h-4 w-4', s.isDefault ? 'fill-amber-400 text-amber-500' : 'text-slate-400')} />
                    </Button>
                    <Button type="button" variant="outline" className="min-h-11" onClick={() => applySavedValues(s)}>
                      Usar estes valores
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label={`Excluir ${s.name}`}
                      disabled={remove.isPending}
                      onClick={() => {
                        if (window.confirm(`Excluir a simulação "${s.name}"?`)) remove.mutate(s.id);
                      }}
                    >
                      <Trash2 className="h-4 w-4 text-rose-600" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
