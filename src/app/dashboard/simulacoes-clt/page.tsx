'use client';

import { useEffect, useRef, useState } from 'react';
import { Loader2, Save, Trash2 } from 'lucide-react';
import { ApiError } from '@/lib/api';
import { formatCurrency } from '@/lib/utils';
import {
  CLT_KIND_LABEL,
  DEFAULT_CLT_INPUTS,
  previewClt,
  useDeleteCltSimulation,
  useSaveCltSimulation,
  useSavedCltSimulations,
  type CltInputs,
  type CltKind,
  type CltResult,
} from '@/lib/clt-simulations';
import { PageHeader } from '@/components/layout/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CltForm } from '@/components/clt/clt-form';
import { CltBreakdown } from '@/components/clt/clt-breakdown';

const KINDS: CltKind[] = ['salary', 'vacation', 'thirteenth', 'plr'];
const errMsg = (e: unknown) => (e instanceof ApiError ? e.message : 'Não deu certo. Tente de novo.');

export default function SimulacoesCltPage() {
  const [kind, setKind] = useState<CltKind>('salary');
  const [drafts, setDrafts] = useState<Record<CltKind, CltInputs>>(DEFAULT_CLT_INPUTS);
  const inputs = drafts[kind];
  const inputsKey = JSON.stringify(inputs);
  const [calc, setCalc] = useState<{ key: string; result: CltResult | null; error: string | null }>({ key: '', result: null, error: null });
  const calculating = calc.key !== inputsKey;
  const result = calc.result;
  const calcError = calculating ? null : calc.error;
  const [name, setName] = useState('');
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const seq = useRef(0);

  const saved = useSavedCltSimulations();
  const save = useSaveCltSimulation();
  const remove = useDeleteCltSimulation();

  // Recalcula no servidor a cada mudança (com uma pequena espera para não disparar a cada tecla).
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

  const onSave = () => {
    const finalName = name.trim() || `${CLT_KIND_LABEL[kind]} ${new Date().toLocaleDateString('pt-BR')}`;
    save.mutate(
      { name: finalName, inputs },
      {
        onSuccess: () => {
          setName('');
          setSaveMsg('Simulação salva.');
        },
        onError: (e) => setSaveMsg(errMsg(e)),
      },
    );
  };

  const shownResult = result && result.kind === kind ? result : null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Simulações CLT"
        description="Calcule salário líquido, férias, 13º e PLR com as tabelas de INSS e IR de 2026, e salve para comparar depois."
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
          <CardContent>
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

            <div className="flex flex-col gap-2 border-t border-slate-100 pt-4 sm:flex-row dark:border-white/[0.06]">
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
            <p className="text-sm text-slate-500">Carregando…</p>
          ) : !saved.data?.length ? (
            <p className="text-sm text-slate-500">Nenhuma simulação salva ainda.</p>
          ) : (
            <ul className="divide-y divide-slate-100 dark:divide-white/[0.06]">
              {saved.data.map((s) => (
                <li key={s.id} className="flex items-center gap-2 py-1">
                  <button
                    type="button"
                    className="flex min-h-11 min-w-0 flex-1 flex-col items-start justify-center rounded-lg px-2 text-left hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                    onClick={() => {
                      setKind(s.kind);
                      setDrafts((d) => ({ ...d, [s.kind]: { ...DEFAULT_CLT_INPUTS[s.kind], ...s.inputs } }));
                      setSaveMsg(null);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    <span className="w-full truncate text-sm font-medium text-slate-800 dark:text-slate-100">{s.name}</span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {CLT_KIND_LABEL[s.kind]} · líquido {formatCurrency(s.net)} · {new Date(s.createdAt).toLocaleDateString('pt-BR')}
                    </span>
                  </button>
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
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
