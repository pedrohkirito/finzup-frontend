'use client';

import { useCallback, useEffect, useState } from 'react';
import { ApplyToField, type ApplyTo } from '@/components/despesas/apply-to-field';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import { useOptimisticList } from '@/hooks/use-optimistic-list';
import { useReorder } from '@/hooks/use-reorder';
import { useMonthStore, useMonths, useIsMonthEditable } from '@/hooks/use-month';
import { invalidateQueriesLater, runOptimisticQuery } from '@/lib/optimistic-cache';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormCurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { Progress } from '@/components/ui/progress';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus } from 'lucide-react';
import Link from 'next/link';
import { CategorySelect } from '@/components/finance/category-select';
import { CATEGORIES_QUERY_KEY } from '@/hooks/use-categories';
import { PageHeader } from '@/components/layout/page-header';
import { InvestmentSimulatorTab } from '@/components/investimentos/investment-simulator-tab';
import { InvestmentPageProvider, type InvestmentTab } from '@/providers/investment-page-provider';
import {
  getInvestmentPageBridgeState,
  resolveInvestmentTabFromUrl,
  subscribeInvestmentPageBridgeState,
  syncInvestmentPageBridgeState,
} from '@/lib/investment-page-bridge';
import { financeTones } from '@/lib/finance-tones';
import { cn, formatCurrency } from '@/lib/utils';
import type { InvestmentEntry, InvestmentSimulation } from '@/types';
import { ItemActions } from '@/components/despesas/item-actions';
import { ExpenseCardLayout } from '@/components/despesas/expense-card-layout';
import { DatedEntryList, EmptyEntries, SignedAmount } from '@/components/finance/dated-entry-list';
import { Checkbox } from '@/components/ui/checkbox';
import { EntryExtrasFields, entryExtrasFormShape, extrasFormValues } from '@/components/finance/entry-extras-fields';
import { EntryExtrasMeta } from '@/components/finance/entry-extras-meta';
import { EmergencyFundCard } from '@/components/baby-steps/emergency-fund-card';
import { HouseDownPaymentCard } from '@/components/baby-steps/house-down-payment-card';
import { useBabySteps } from '@/hooks/use-baby-steps';
import { useMethodVisible } from '@/hooks/use-finance-scope';
import { BABY_STEPS_ENABLED } from '@/lib/feature-flags';
import { ConnectedHoldingsCard } from '@/components/open-finance/connected-holdings';
import { ChartCardSkeleton, ListRowsSkeleton } from '@/components/layout/page-skeletons';

const goalSchema = z.object({ targetAmount: z.coerce.number().nonnegative() });
const entrySchema = z.object({
  name: z.string().min(1),
  amount: z.coerce.number().positive(),
  notes: z.string().optional(),
  carryForward: z.boolean().optional(),
  budgetTemplateId: z.string().nullable().optional(),
  ...entryExtrasFormShape,
});

/** Meta do mês = soma dos limites das categorias de investimento. */
type InvestmentGoal = {
  targetAmount: string | number;
  /** Dá para editar aqui (uma categoria de investimento); com várias, ajusta-se na tela de categorias. */
  editable?: boolean;
  categories?: { id: string; name: string; limit: number }[];
};

function InvestmentAportesTab() {
  const { selectedMonthId } = useMonthStore();
  const { data: months } = useMonths();
  const selectedMonth = months?.find((m) => m.id === selectedMonthId);
  const isMonthOpen = useIsMonthEditable(selectedMonth);
  const [open, setOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<InvestmentEntry | null>(null);
  // Alcance da edição de aporte recorrente.
  const [applyTo, setApplyTo] = useState<ApplyTo>('this_and_next');
  const queryClient = useQueryClient();
  const reorder = useReorder();
  const investmentsKey = ['investments', selectedMonthId] as const;
  const optimistic = useOptimisticList<InvestmentEntry>(investmentsKey);
  const goalKey = ['investment-goal', selectedMonthId] as const;

  const { data: goal } = useQuery({
    queryKey: goalKey,
    queryFn: () => api.get<InvestmentGoal | null>(`/months/${selectedMonthId}/investments/goal`),
    enabled: !!selectedMonthId,
  });

  const { data: entries } = useQuery({
    queryKey: investmentsKey,
    queryFn: () => api.get<InvestmentEntry[]>(`/months/${selectedMonthId}/investments`),
    enabled: !!selectedMonthId,
  });

  const goalForm = useForm({ resolver: zodResolver(goalSchema) });
  const entryForm = useForm({ resolver: zodResolver(entrySchema), defaultValues: { carryForward: false } });
  const editForm = useForm({ resolver: zodResolver(entrySchema), defaultValues: { carryForward: false } });

  const openEdit = (entry: InvestmentEntry) => {
    editForm.reset({
      name: entry.name,
      amount: Number(entry.amount),
      notes: entry.notes ?? undefined,
      carryForward: !!entry.carryForward,
      budgetTemplateId: entry.budgetTemplateId ?? null,
      ...extrasFormValues(entry),
    });
    setEditTarget(entry);
  };

  const renderEntryFields = (form: typeof entryForm) => (
    <>
      <div className="space-y-2">
        <Label>Nome</Label>
        <Input placeholder="Ex: Reserva de emergência, Aposentadoria" {...form.register('name')} />
      </div>
      <div className="space-y-2">
        <Label>Valor</Label>
        <FormCurrencyInput control={form.control} name="amount" placeholder="0,00" />
      </div>
      <CategorySelect
        kind="investment"
        scope={form.watch('scope') ?? 'personal'}
        spaceId={form.watch('spaceId')}
        value={form.watch('budgetTemplateId')}
        onChange={(v) => form.setValue('budgetTemplateId', v)}
      />
      <div className="space-y-2">
        <Label>Notas (opcional)</Label>
        <Input {...form.register('notes')} />
      </div>
      <div className="flex items-start gap-2">
        <Checkbox
          id={`carryForward-${form === entryForm ? 'new' : 'edit'}`}
          checked={!!form.watch('carryForward')}
          onCheckedChange={(v) => form.setValue('carryForward', !!v)}
          className="mt-0.5"
        />
        <Label htmlFor={`carryForward-${form === entryForm ? 'new' : 'edit'}`} className="leading-snug">
          Aporte recorrente
          <span className="block text-xs font-normal text-slate-400">Repete no mês seguinte ao fechar o mês.</span>
        </Label>
      </div>
      <EntryExtrasFields form={form} recurring={!!form.watch('carryForward')} />
    </>
  );

  useEffect(() => {
    if (goal) {
      goalForm.reset({ targetAmount: Number(goal.targetAmount) });
    }
  }, [goal, goalForm]);

  const totalInvested = entries?.reduce((sum, e) => sum + Number(e.amount), 0) ?? 0;
  const target = goal ? Number(goal.targetAmount) : 0;
  const progress = target > 0 ? Math.min(100, (totalInvested / target) * 100) : 0;

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="flex items-baseline justify-between gap-3">
          <p className="text-sm text-slate-500">Aportado no mês</p>
          <p className={cn('text-lg font-semibold tabular-nums', financeTones.investment.amount)}>
            {formatCurrency(totalInvested)}
            {target > 0 && (
              <span className="ml-1 text-sm font-normal text-slate-500">de {formatCurrency(target)}</span>
            )}
          </p>
        </div>
        {target > 0 && <Progress value={progress} className="h-1.5" />}
          {goal && goal.editable === false ? (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              A meta é a soma das suas {goal.categories?.length ?? 0} categorias de investimento.{' '}
              <Link href="/dashboard/categorias" className="font-semibold text-brand-600 hover:underline dark:text-brand-300">
                Ajustar nas categorias
              </Link>
            </p>
          ) : isMonthOpen && (
            <form
              onSubmit={goalForm.handleSubmit(async (data) => {
                await runOptimisticQuery(
                  queryClient,
                  goalKey,
                  (prev) => ({ ...(prev ?? {}), targetAmount: data.targetAmount }),
                  async () => {
                    await api.put(`/months/${selectedMonthId}/investments/goal`, data);
                    invalidateQueriesLater(queryClient, [['months'], ['budgets'], CATEGORIES_QUERY_KEY]);
                  },
                );
              })}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <FormCurrencyInput
                control={goalForm.control}
                name="targetAmount"
                placeholder="Quanto quer guardar este mês?"
              />
              <Button type="submit" className="w-full sm:w-auto sm:shrink-0">
                Salvar meta
              </Button>
            </form>
      )}
    </div>

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-lg font-semibold">Aportes do mês</h2>
        <Dialog open={open} onOpenChange={setOpen}>
          {isMonthOpen && (
            <DialogTrigger asChild>
              <Button className="w-full sm:w-auto">
                <Plus className="h-4 w-4" /> Novo aporte
              </Button>
            </DialogTrigger>
          )}
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Novo aporte</DialogTitle>
            </DialogHeader>
            <form
              onSubmit={entryForm.handleSubmit(async (data) => {
                const draft: InvestmentEntry = {
                  id: optimistic.tempId(),
                  name: data.name,
                  amount: data.amount,
                  notes: data.notes ?? null,
                  carryForward: !!data.carryForward,
                  day: data.day ?? null,
                  scope: data.scope ?? 'personal',
                  spaceId: data.spaceId ?? '',
                  bankAccountId: data.bankAccountId ?? null,
                  budgetTemplateId: data.budgetTemplateId ?? null,
                };
                // Sem categoria escolhida: o servidor usa a única categoria de investimento do espaço.
                const { budgetTemplateId, ...rest } = data;
                const payload = budgetTemplateId ? { ...rest, budgetTemplateId } : rest;
                await optimistic.add(draft, () => api.post<InvestmentEntry>(`/months/${selectedMonthId}/investments`, payload));
                invalidateQueriesLater(queryClient, [['budgets']]);
                entryForm.reset();
                setOpen(false);
              })}
              className="space-y-4"
            >
              {renderEntryFields(entryForm)}
              <Button type="submit" className="w-full">
                Salvar
              </Button>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {entries === undefined && <ListRowsSkeleton rows={5} />}
      {entries?.length === 0 && (
        <EmptyEntries
          message="Nenhum aporte neste mês."
          action={
            isMonthOpen ? (
              <Button variant="outline" className="h-11" onClick={() => setOpen(true)}>
                <Plus className="h-4 w-4" />
                Adicionar aporte
              </Button>
            ) : null
          }
        />
      )}
      {entries && entries.length > 0 && (
        <DatedEntryList
          items={entries}
          sortable={!!isMonthOpen}
          onReorder={(items) =>
            reorder(['investments', selectedMonthId], `/months/${selectedMonthId}/investments/reorder`, items)
          }
        >
          {(entry) => (
            <ExpenseCardLayout
              title={entry.name}
              meta={
                <EntryExtrasMeta
                  entry={entry}
                  recurring={!!entry.carryForward}
                  hideDay
                  prefix={[entry.carryForward ? 'Recorrente' : null, entry.notes]}
                />
              }
              amount={<SignedAmount tone="investment" value={Number(entry.amount)} />}
              actions={
                <ItemActions
                  readOnly={!isMonthOpen}
                  itemName={entry.name}
                  onEdit={() => openEdit(entry)}
                  onDelete={() => optimistic.remove(entry.id, () => api.delete(`/months/${selectedMonthId}/investments/${entry.id}`))}
                />
              }
            />
          )}
        </DatedEntryList>
      )}

      <Dialog open={!!editTarget} onOpenChange={(isOpen) => { if (!isOpen) { setEditTarget(null); setApplyTo('this_and_next'); } }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Editar aporte</DialogTitle>
          </DialogHeader>
          {editTarget && (
            <form
              onSubmit={editForm.handleSubmit(async (data) => {
                const id = editTarget.id;
                const scoped = !!editTarget.carryForward && applyTo !== 'this';
                await optimistic.patch(id, { ...data, amount: data.amount }, () =>
                  api.patch<InvestmentEntry>(`/months/${selectedMonthId}/investments/${id}`, editTarget.carryForward ? { ...data, applyTo } : data),
                );
                if (scoped) void queryClient.invalidateQueries({ queryKey: ['investments'] });
                setEditTarget(null);
                setApplyTo('this_and_next');
              })}
              className="space-y-4"
            >
              {renderEntryFields(editForm)}
              {editTarget.carryForward && (
                <ApplyToField label="Aplicar a mudança a" value={applyTo} onChange={setApplyTo} />
              )}
              <Button type="submit" className="w-full">
                Salvar alterações
              </Button>
            </form>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}

export default function InvestimentosPage() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const { data: babySteps } = useBabySteps();
  // Reserva e entrada da casa são passos do Método (só PF): somem quando uma empresa está aberta.
  const methodVisible = useMethodVisible();
  const methodTabs = BABY_STEPS_ENABLED && methodVisible;
  const tabFromUrl = resolveInvestmentTabFromUrl(pathname, searchParams.get('tab'));
  const [activeTab, setActiveTab] = useState<InvestmentTab>(tabFromUrl ?? 'aportes');
  const { data: simulations } = useQuery({
    queryKey: ['investment-simulations'],
    queryFn: () => api.get<InvestmentSimulation[]>('/investment-simulations'),
  });
  const [selectedSimulationId, setSelectedSimulationId] = useState<string | null>(null);
  const handleSelectSimulation = useCallback((id: string) => {
    const nextId = id || null;
    setSelectedSimulationId(nextId);
    syncInvestmentPageBridgeState({ selectedSimulationId: nextId });
  }, []);

  const handleTabChange = useCallback(
    (tab: InvestmentTab) => {
      setActiveTab(tab);
      syncInvestmentPageBridgeState({ activeTab: tab });

      const params = new URLSearchParams(searchParams.toString());
      if (tab === 'aportes') {
        params.delete('tab');
        params.delete('simulation');
      } else {
        params.set('tab', tab);
        if (tab !== 'simulador') {
          params.delete('simulation');
        }
      }
      const query = params.toString();
      router.replace(query ? `${pathname}?${query}` : pathname, { scroll: false });
    },
    [pathname, router, searchParams],
  );

  useEffect(() => {
    const tab = resolveInvestmentTabFromUrl(pathname, searchParams.get('tab'));
    if (tab) {
      setActiveTab(tab);
      syncInvestmentPageBridgeState({ activeTab: tab });
    } else if (!searchParams.get('tab')) {
      setActiveTab('aportes');
      syncInvestmentPageBridgeState({ activeTab: 'aportes' });
    }
  }, [pathname, searchParams]);

  useEffect(() => {
    const simulationFromUrl = searchParams.get('simulation');
    if (simulationFromUrl) {
      setSelectedSimulationId(simulationFromUrl);
      syncInvestmentPageBridgeState({ selectedSimulationId: simulationFromUrl });
    }
  }, [searchParams]);

  useEffect(() => {
    return subscribeInvestmentPageBridgeState(() => {
      const bridge = getInvestmentPageBridgeState();
      setActiveTab(bridge.activeTab);
      if (bridge.selectedSimulationId) {
        setSelectedSimulationId(bridge.selectedSimulationId);
      }
    });
  }, []);

  useEffect(() => {
    if (simulations?.length && !selectedSimulationId) {
      setSelectedSimulationId(simulations[0].id);
    }
  }, [simulations, selectedSimulationId]);

  return (
    <InvestmentPageProvider activeTab={activeTab} selectedSimulationId={selectedSimulationId}>
      <div className="space-y-6">
        <PageHeader
          title="Investimentos"
          description={
            methodTabs
              ? 'Reserva, aportes, entrada da casa e simulações'
              : 'Aportes do mês e simulações de longo prazo'
          }
        />

        <ConnectedHoldingsCard />

        <Tabs
          value={!methodTabs && (activeTab === 'reserva' || activeTab === 'casa') ? 'aportes' : activeTab}
          onValueChange={(v) => handleTabChange(v as InvestmentTab)}
          className="w-full"
        >
          <TabsList className="flex h-auto flex-wrap gap-1">
            {methodTabs && <TabsTrigger value="reserva">Reserva</TabsTrigger>}
            <TabsTrigger value="aportes">Aportes</TabsTrigger>
            {methodTabs && <TabsTrigger value="casa">Casa</TabsTrigger>}
            <TabsTrigger value="simulador">Simulador</TabsTrigger>
          </TabsList>
          {methodTabs && (
            <TabsContent value="reserva" className="mt-4">
              {babySteps ? (
                <EmergencyFundCard state={babySteps} />
              ) : (
                <ChartCardSkeleton height="h-32" />
              )}
            </TabsContent>
          )}
          <TabsContent value="aportes" className="mt-4">
            <InvestmentAportesTab />
          </TabsContent>
          {methodTabs && (
            <TabsContent value="casa" className="mt-4">
              {babySteps ? (
                <HouseDownPaymentCard state={babySteps} />
              ) : (
                <ChartCardSkeleton height="h-32" />
              )}
            </TabsContent>
          )}
          <TabsContent value="simulador" className="mt-4">
            <InvestmentSimulatorTab
              selectedSimulationId={selectedSimulationId}
              onSelectSimulation={handleSelectSimulation}
            />
          </TabsContent>
        </Tabs>
      </div>
    </InvestmentPageProvider>
  );
}
