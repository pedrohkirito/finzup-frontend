'use client';

import { useState, useEffect } from 'react';
import { ApplyToField, type ApplyTo } from '@/components/despesas/apply-to-field';
import { existedInMonth } from '@/lib/year-month';
import { defaultPurchaseDate, monthShortLabel, purchasePreview } from '@/lib/card-bills';
import { todayInSaoPaulo } from '@/lib/today-sp';
import { PurchaseDateField } from '@/components/despesas/purchase-date-field';
import { CardBillsTab } from '@/components/despesas/card-bills-tab';
import { useSearchParams } from 'next/navigation';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useForm, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { api } from '@/lib/api';
import { invalidateQueriesLater, runOptimisticQuery } from '@/lib/optimistic-cache';
import { useMonthStore, useMonths, useIsMonthEditable } from '@/hooks/use-month';
import { useReorder } from '@/hooks/use-reorder';
import { expenseAmountTone, financeTones } from '@/lib/finance-tones';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { FormCurrencyInput } from '@/components/ui/currency-input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogForm, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { CreditPaymentToggle } from '@/components/despesas/credit-payment-toggle';
import { ItemActions } from '@/components/despesas/item-actions';
import { ExpenseCardLayout } from '@/components/despesas/expense-card-layout';
import {
  installmentProgressLabel,
  isInstallmentPlanSettled,
  mergeReorderedSubset,
  splitInstallmentPlansForMonth,
} from '@/components/despesas/installment-progress';
import { AnticipateInstallmentsSection } from '@/components/despesas/anticipate-installments-dialog';
import { SortableList } from '@/components/despesas/sortable-list';
import { PaymentMethodField } from '@/components/payment-methods/payment-method-field';
import { cn, formatCurrency } from '@/lib/utils';
import { ReceivableBadge } from '@/components/despesas/receivable-badge';
import { receivableFormValues } from '@/lib/receivables';
import { PocketBadge } from '@/components/despesas/pocket-badge';
import type {
  ExpenseEntry,
  FixedExpenseTemplate,
  InstallmentPlan,
  Subscription,
  Financing,
  FinancingEntry,
  PaymentMethod,
  MonthSummary,
} from '@/types';
import { ChevronRight, Plus } from 'lucide-react';
import { PageHeader } from '@/components/layout/page-header';
import { ListRowsSkeleton } from '@/components/layout/page-skeletons';
import { Skeleton } from '@/components/ui/skeleton';
import { SnowballDebtsCard } from '@/components/baby-steps/snowball-debts-card';
import { useBabySteps } from '@/hooks/use-baby-steps';
import { useBusinessView, useMethodVisible } from '@/hooks/use-finance-scope';
import { useSelectedSpace } from '@/hooks/use-spaces';
import { DuePaymentToggle } from '@/components/despesas/due-payment-toggle';
import { TaxTemplatesDialog } from '@/components/despesas/tax-templates-dialog';
import { EntrySuggestionSync } from '@/components/finance/entry-suggestion-sync';
import { CategorySelect } from '@/components/finance/category-select';
import { OneOffExpenseForm, oneOffExpenseSchema, type OneOffExpenseInput, type OneOffExpenseValues } from '@/components/despesas/one-off-expense-form';
import { EntryExtrasFields, entryExtrasFormShape, extrasFormValues } from '@/components/finance/entry-extras-fields';
import { EntryExtrasMeta } from '@/components/finance/entry-extras-meta';
import { CategoryChip, DatedEntryList, EmptyEntries, SignedAmount } from '@/components/finance/dated-entry-list';
import { EntrySearchEmpty, EntrySearchField, useEntryFilter } from '@/components/finance/entry-search';

function withPaidAt<T extends { id: string; paidAt?: string | null }>(
  items: T[] | undefined,
  id: string,
  paid: boolean,
): T[] | undefined {
  if (!items) return items;
  const paidAt = paid ? new Date().toISOString() : null;
  return items.map((item) => (item.id === id ? { ...item, paidAt } : item));
}

const EXPENSE_TABS = [
  { value: 'avulsas', label: 'Avulsas' },
  { value: 'fixas', label: 'Fixas' },
  { value: 'parceladas', label: 'Parceladas' },
  { value: 'assinaturas', label: 'Assinaturas' },
  { value: 'financiamentos', label: 'Financiamentos' },
  { value: 'cartoes', label: 'Cartões' },
] as const;

type ExpenseTab = (typeof EXPENSE_TABS)[number]['value'];

function isExpenseTab(value: string | null): value is ExpenseTab {
  return EXPENSE_TABS.some((tab) => tab.value === value);
}


const installmentSchema = z
  .object({
    name: z.string().min(1),
    totalInstallments: z.coerce.number().int().min(1),
    installmentAmount: z.coerce.number().positive().optional(),
    totalAmount: z.coerce.number().positive().optional(),
    installmentsPaid: z.coerce.number().int().min(0).default(0),
    /** Data da compra (AAAA-MM-DD): o app calcula a parcela do mês e as faturas. */
    purchaseDate: z.string().optional().nullable(),
    paymentMethodId: z.string().uuid(),
    budgetTemplateId: z.string().uuid().optional().nullable(),
    ...entryExtrasFormShape,
  })
  .refine((d) => d.installmentsPaid <= d.totalInstallments, {
    message: 'Parcelas pagas não pode ser maior que o total',
  });

const fixedTemplateSchema = z.object({
  name: z.string().min(1),
  defaultAmount: z.coerce.number().nonnegative(),
  paymentMethodId: z.string().optional(),
  budgetTemplateId: z.string().uuid().optional().nullable(),
  ...entryExtrasFormShape,
});

const subscriptionSchema = z.object({
  name: z.string().min(1),
  amount: z.coerce.number().positive(),
  paymentMethodId: z.string().uuid(),
  budgetTemplateId: z.string().uuid().optional().nullable(),
  ...entryExtrasFormShape,
});

const financingSchema = z.object({
  name: z.string().min(1),
  installmentAmount: z.coerce.number().positive(),
  totalInstallments: z.coerce.number().int().min(1),
  installmentsPaid: z.coerce.number().int().min(0).default(0),
  earlyPaymentAmount: z.coerce.number().min(0).default(0),
  paymentMethodId: z.string().uuid(),
  ...entryExtrasFormShape,
});

/** O valor no formulário é diferente do que o mês tinha ao abrir a edição? */
function amountEdited(value: unknown, start: number | null) {
  if (start === null) return false;
  const n = Number(value);
  return Number.isFinite(n) && Math.round(n * 100) !== Math.round(start * 100);
}

type EditType = 'one_off' | 'fixed' | 'installment' | 'subscription' | 'financing';

/**
 * Qual parcela do financiamento pode ser cancelada.
 * Com série (financiamentos novos ou migrados), adiantar quita as últimas: só a antecipação mais recente
 * (a de menor número entre as antecipadas) pode ser desfeita, e a parcela regular do mês só depois das
 * antecipações daquele mês. Sem série, vale a regra antiga: só a parcela de número mais alto.
 */
function canCancelFinancingEntry(entry: FinancingEntry, financing: Financing) {
  const entries = financing.financingEntries ?? [];
  if (financing.seriesStartYear) {
    const effectiveTotal = financing.totalInstallments - (financing.anticipatedInstallments ?? 0);
    if (entry.installmentNumber > effectiveTotal) return entry.installmentNumber === effectiveTotal + 1;
    return !entries.some((e) => e.financialMonthId === entry.financialMonthId && e.installmentNumber > effectiveTotal);
  }
  const highest = Math.max(0, ...entries.map((e) => e.installmentNumber));
  if (entry.installmentNumber !== highest) return false;
  const paid = financing.installmentsPaid;
  return entry.installmentNumber === paid || entry.installmentNumber === paid + 1;
}

/** Na edição, as parcelas pagas vêm dos meses fechados: o app conta, o usuário não digita. */
function withoutPaid<T extends { installmentsPaid?: number }>(data: T): Omit<T, 'installmentsPaid'> {
  const rest = { ...data };
  delete rest.installmentsPaid;
  return rest;
}

function PaidInstallmentsNote({ paid }: { paid: number }) {
  return (
    <p className="text-xs text-slate-500 dark:text-slate-400">
      {paid === 1 ? '1 parcela paga' : `${paid} parcelas pagas`} até o último mês fechado. O app conta sozinho a cada
      fechamento; para quitar parcelas antes, use antecipar.
    </p>
  );
}

export default function DespesasPage() {
  const { selectedMonthId } = useMonthStore();
  const { data: months } = useMonths();
  const selectedMonth = months?.find((m) => m.id === selectedMonthId);
  const isMonthOpen = useIsMonthEditable(selectedMonth);
  const queryClient = useQueryClient();
  const reorder = useReorder();
  const searchParams = useSearchParams();
  const { data: babySteps } = useBabySteps();
  const methodVisible = useMethodVisible();
  const businessView = useBusinessView();
  const selectedSpace = useSelectedSpace();
  const tabParam = searchParams.get('tab');
  const initialTab = isExpenseTab(tabParam) ? tabParam : 'avulsas';
  const [expenseTab, setExpenseTab] = useState<ExpenseTab>(initialTab);
  const [dialog, setDialog] = useState<string | null>(null);
  const [editTarget, setEditTarget] = useState<{ type: EditType; id: string } | null>(null);
  // Alcance da mudança de valor de assinatura/parcelamento e o valor que o mês tinha ao abrir a edição.
  const [applyTo, setApplyTo] = useState<ApplyTo>('this_and_next');
  const [editStartAmount, setEditStartAmount] = useState<number | null>(null);

  useEffect(() => {
    if (isExpenseTab(tabParam)) {
      setExpenseTab(tabParam);
    }
  }, [tabParam]);

  const invalidate = () =>
    invalidateQueriesLater(queryClient, [['months'], ['summary'], ['expenses'], ['cash-flow'], ['reports'], ['bank-accounts'], ['installments'], ['baby-steps'], ['receivables'], ['pockets']]);

  const { data: methods } = useQuery({
    queryKey: ['payment-methods'],
    queryFn: () => api.get<PaymentMethod[]>('/payment-methods'),
  });

  const { data: oneOff } = useQuery({
    queryKey: ['expenses', selectedMonthId, 'one_off'],
    queryFn: () => api.get<ExpenseEntry[]>(`/months/${selectedMonthId}/expenses?type=one_off`),
    enabled: !!selectedMonthId,
  });

  const { data: fixed } = useQuery({
    queryKey: ['fixed-templates'],
    queryFn: () => api.get<FixedExpenseTemplate[]>('/fixed-expense-templates'),
  });

  const { data: fixedEntries } = useQuery({
    queryKey: ['expenses', selectedMonthId, 'fixed'],
    queryFn: () => api.get<ExpenseEntry[]>(`/months/${selectedMonthId}/expenses?type=fixed`),
    enabled: !!selectedMonthId,
  });

  const { data: installments } = useQuery({
    queryKey: ['installments'],
    queryFn: () => api.get<InstallmentPlan[]>('/installment-plans'),
  });

  const { data: subscriptions } = useQuery({
    queryKey: ['subscriptions'],
    queryFn: () => api.get<Subscription[]>('/subscriptions'),
  });

  const { data: financings } = useQuery({
    queryKey: ['financings'],
    queryFn: () => api.get<Financing[]>('/financings'),
  });
  const financingSearch = useEntryFilter(financings ?? []);


  const { data: summary } = useQuery({
    queryKey: ['months', selectedMonthId, 'summary'],
    queryFn: () => api.get<MonthSummary>(`/months/${selectedMonthId}/summary`),
    enabled: !!selectedMonthId,
  });

  const expenseForm = useForm<OneOffExpenseInput, unknown, OneOffExpenseValues>({ resolver: zodResolver(oneOffExpenseSchema) });
  const fixedTemplateForm = useForm({ resolver: zodResolver(fixedTemplateSchema) });
  const installmentForm = useForm({ resolver: zodResolver(installmentSchema), defaultValues: { installmentsPaid: 0 } });
  const [watchedInstallmentMethod, watchedPurchaseDate, watchedInstallmentTotal] = useWatch({
    control: installmentForm.control,
    name: ['paymentMethodId', 'purchaseDate', 'totalInstallments'],
  });
  const installmentCard = methods?.find((m) => m.id === watchedInstallmentMethod) ?? null;
  const editedInstallment = editTarget?.type === 'installment' ? installments?.find((p) => p.id === editTarget.id) : undefined;
  const installmentPreview = selectedMonth
    ? purchasePreview({
        purchaseDate: watchedPurchaseDate,
        totalInstallments: Number(watchedInstallmentTotal ?? 0) - (editedInstallment?.anticipatedInstallments ?? 0),
        screenMonth: selectedMonth,
        card: installmentCard,
      })
    : null;
  // Sem data (ou data incompleta) o backend é quem responde; só bloqueia a prévia que já sabe que vai ser recusada.
  const installmentPreviewOk = !installmentPreview || installmentPreview.ok;
  const subscriptionForm = useForm({ resolver: zodResolver(subscriptionSchema) });
  const financingForm = useForm({ resolver: zodResolver(financingSchema), defaultValues: { installmentsPaid: 0, earlyPaymentAmount: 0 } });

  const defaultMethod = methods?.find((m) => m.isDefault)?.id;

  const openEdit = (type: EditType, item: ExpenseEntry | FixedExpenseTemplate | InstallmentPlan | Subscription | Financing) => {
    if (type === 'one_off') {
      const e = item as ExpenseEntry;
      expenseForm.reset({
        name: e.name,
        ...receivableFormValues(e),
        paymentMethodId: e.paymentMethodId ?? defaultMethod,
        budgetTemplateId: e.budgetTemplateId ?? null,
        pocketId: e.pocket?.id ?? null,
        ...extrasFormValues(e),
      });
    } else if (type === 'fixed') {
      const t = item as FixedExpenseTemplate;
      // O valor vem da conta deste mês (pode ter sido ajustada só nele); sem conta, o valor do modelo.
      const monthEntry = fixedEntries?.find((e) => e.templateId === t.id);
      setApplyTo('this_and_next');
      fixedTemplateForm.reset({
        name: t.name,
        defaultAmount: Number(monthEntry?.amount ?? t.defaultAmount),
        paymentMethodId: t.paymentMethodId ?? defaultMethod,
        budgetTemplateId: t.budgetTemplateId ?? null,
        ...extrasFormValues(t),
      });
    } else if (type === 'installment') {
      const p = item as InstallmentPlan;
      const monthEntry = p.installmentEntries?.find((e) => e.financialMonthId === selectedMonthId);
      const amount = Number(monthEntry?.amount ?? p.installmentAmount);
      setApplyTo('this_and_next');
      setEditStartAmount(amount);
      installmentForm.reset({
        name: p.name,
        totalInstallments: p.totalInstallments,
        installmentAmount: amount,
        installmentsPaid: p.installmentsPaid,
        purchaseDate: p.purchaseDate ?? '',
        paymentMethodId: p.paymentMethod.id,
        budgetTemplateId: p.budgetTemplateId ?? null,
        ...extrasFormValues(p),
      });
    } else if (type === 'subscription') {
      const s = item as Subscription;
      const monthEntry = s.subscriptionEntries?.find((e) => e.financialMonthId === selectedMonthId);
      const amount = Number(monthEntry?.amount ?? s.amount);
      setApplyTo('this_and_next');
      setEditStartAmount(amount);
      subscriptionForm.reset({
        name: s.name,
        amount,
        paymentMethodId: s.paymentMethod.id,
        budgetTemplateId: s.budgetTemplateId ?? null,
        ...extrasFormValues(s),
      });
    } else {
      const f = item as Financing;
      financingForm.reset({
        name: f.name,
        installmentAmount: Number(f.installmentAmount),
        totalInstallments: f.totalInstallments,
        installmentsPaid: f.installmentsPaid,
        earlyPaymentAmount: Number(f.earlyPaymentAmount),
        paymentMethodId: f.paymentMethod.id,
        ...extrasFormValues(f),
      });
    }
    setEditTarget({ type, id: item.id });
  };

  const installmentLists = splitInstallmentPlansForMonth(installments ?? [], selectedMonthId);

  const renderInstallmentPlan = (p: InstallmentPlan) => {
    const monthEntry = p.installmentEntries?.find((e) => e.financialMonthId === selectedMonthId);
    const isCredit = p.paymentMethod?.type === 'credit';
    const isPaid = !!monthEntry?.paidAt;
    const settled = isInstallmentPlanSettled(p);

    const setPaid = async (paid: boolean) => {
      if (!monthEntry || paid === isPaid) return;
      const key = ['installments'] as const;
      const previous = queryClient.getQueryData<InstallmentPlan[]>(key);
      const paidAt = paid ? new Date().toISOString() : null;
      queryClient.setQueryData<InstallmentPlan[]>(key, (old) =>
        old?.map((plan) =>
          plan.id !== p.id
            ? plan
            : {
                ...plan,
                installmentEntries: plan.installmentEntries?.map((entry) =>
                  entry.id === monthEntry.id ? { ...entry, paidAt } : entry,
                ),
              },
        ),
      );
      try {
        await api.patch(`/installment-plans/entries/${monthEntry.id}/paid`, { paid });
        invalidate();
      } catch (error) {
        queryClient.setQueryData(key, previous);
        throw error;
      }
    };

    return (
      <ExpenseCardLayout
        title={p.name}
        meta={
          <EntryExtrasMeta
            entry={p}
            recurring
            hideDay
            prefix={[
              p.paymentMethod?.name,
              installmentProgressLabel(p, selectedMonthId),
              p.purchaseDate ? `compra em ${p.purchaseDate.split('-').reverse().join('/')}` : null,
            ]}
          />
        }
        badges={p.budgetTemplate ? <CategoryChip name={p.budgetTemplate.name} /> : null}
        amount={
          <SignedAmount
            tone={expenseAmountTone(!!monthEntry && isCredit, isPaid)}
            value={Number(monthEntry?.amount ?? p.installmentAmount)}
            suffix={!monthEntry && !settled ? <span className="ml-0.5 text-xs font-medium text-slate-400">/mês</span> : null}
          />
        }
        status={
          monthEntry && isCredit ? (
            <CreditPaymentToggle
              isPaid={isPaid}
              isMonthOpen={!!isMonthOpen}
              onChange={setPaid}
            />
          ) : null
        }
        actions={
          <ItemActions
            itemName={p.name}
            confirmTitle="Remover despesa"
            onEdit={() => openEdit('installment', p)}
            onDelete={async () => {
              await api.delete(`/installment-plans/${p.id}`);
              invalidate();
            }}
          />
        }
      >
        <AnticipateInstallmentsSection plan={p} methods={methods ?? []} onChanged={invalidate} />
      </ExpenseCardLayout>
    );
  };

  return (
    <div className="space-y-6 md:space-y-8">
      <PageHeader
        title="Despesas"
        description={
          <>
            Total do mês{' '}
            {summary === undefined ? (
              <Skeleton className="inline-block h-4 w-24 align-middle" />
            ) : (
              <span className={cn('font-semibold', financeTones.expense.amount)}>
                {formatCurrency(summary.totalExpenses ?? 0)}
              </span>
            )}
          </>
        }
      />

      {methodVisible && babySteps?.steps.some((step) => step.step === 2 && step.status === 'current') && (
        <SnowballDebtsCard
          state={babySteps}
          hideWhenEmpty
          manageHref="/dashboard/despesas?tab=parceladas"
        />
      )}

      <Tabs value={expenseTab} onValueChange={(value) => isExpenseTab(value) && setExpenseTab(value)}>
        <TabsList>
          {EXPENSE_TABS.map((tab) => (
            <TabsTrigger key={tab.value} value={tab.value}>
              {tab.label}
            </TabsTrigger>
          ))}
        </TabsList>

        <TabsContent value="avulsas" className="space-y-4 pt-4 sm:pt-5">
          {isMonthOpen && (
          <Dialog
            open={dialog === 'expense'}
            onOpenChange={(o) => {
              // O formulário é o mesmo da edição: limpa para a despesa nova vir com data de hoje e conta padrão.
              if (o) expenseForm.reset({});
              setDialog(o ? 'expense' : null);
            }}
          >
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4" /> Nova despesa avulsa</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Nova despesa avulsa</DialogTitle></DialogHeader>
              <OneOffExpenseForm
                form={expenseForm}
                methods={methods ?? []}
                defaultMethod={defaultMethod}
                submitLabel="Salvar"
                onSubmit={async (data) => {
                  await api.post(`/months/${selectedMonthId}/expenses`, {
                    ...data,
                    paymentMethodId: data.paymentMethodId || defaultMethod,
                    budgetTemplateId: data.budgetTemplateId ?? null,
                  });
                  invalidate();
                  expenseForm.reset();
                  setDialog(null);
                }}
              />
            </DialogContent>
          </Dialog>
          )}

          {oneOff === undefined && <ListRowsSkeleton rows={6} />}
          {oneOff?.length === 0 && (
            <EmptyEntries
              message="Nenhuma despesa avulsa neste mês."
              action={
                isMonthOpen ? (
                  <Button variant="outline" className="h-11" onClick={() => {
                    expenseForm.reset({});
                    setDialog('expense');
                  }}>
                    <Plus className="h-4 w-4" />
                    Adicionar despesa
                  </Button>
                ) : null
              }
            />
          )}
          {oneOff && oneOff.length > 0 && (
            <DatedEntryList
              items={oneOff}
              sortable={!!isMonthOpen}
              onReorder={(items) =>
                reorder(['expenses', selectedMonthId, 'one_off'], `/months/${selectedMonthId}/expenses/reorder`, items)
              }
            >
              {(e) => {
                const isCredit = e.paymentMethod?.type === 'credit';
                const isPaid = !!e.paidAt;

                const setPaid = async (paid: boolean) => {
                  if (paid === isPaid || !selectedMonthId) return;
                  const key = ['expenses', selectedMonthId, 'one_off'] as const;
                  const previous = queryClient.getQueryData<ExpenseEntry[]>(key);
                  queryClient.setQueryData(key, withPaidAt(previous, e.id, paid));
                  try {
                    await api.patch(`/months/${selectedMonthId}/expenses/${e.id}/paid`, { paid });
                    invalidate();
                  } catch (error) {
                    queryClient.setQueryData(key, previous);
                    throw error;
                  }
                };

                return (
                  <ExpenseCardLayout
                    title={e.name}
                    meta={<EntryExtrasMeta entry={e} hideDay prefix={[e.paymentMethod?.name]} />}
                    badges={
                      e.budgetTemplate || e.receivables?.length || e.pocket ? (
                        <>
                          {e.budgetTemplate ? <CategoryChip name={e.budgetTemplate.name} /> : null}
                          <ReceivableBadge expense={e} />
                          <PocketBadge expense={e} />
                        </>
                      ) : null
                    }
                    amount={<SignedAmount tone={expenseAmountTone(isCredit, isPaid)} value={Number(e.amount)} />}
                    status={
                      isCredit ? (
                        <CreditPaymentToggle
                          isPaid={isPaid}
                          isMonthOpen={!!isMonthOpen}
                          onChange={setPaid}
                        />
                      ) : null
                    }
                    actions={
                      <ItemActions
                        readOnly={!isMonthOpen}
                        itemName={e.name}
                        confirmTitle="Remover despesa"
                        onEdit={() => openEdit('one_off', e)}
                        onDelete={() => {
                          const key = ['expenses', selectedMonthId, 'one_off'] as const;
                          void runOptimisticQuery<ExpenseEntry[]>(
                            queryClient,
                            key,
                            (prev) => prev?.filter((row) => row.id !== e.id),
                            async () => {
                              await api.delete(`/months/${selectedMonthId}/expenses/${e.id}`);
                              invalidate();
                            },
                          );
                        }}
                      />
                    }
                  />
                );
              }}
            </DatedEntryList>
          )}
        </TabsContent>

        <TabsContent value="fixas" className="space-y-4 pt-4 sm:pt-5">
          <Dialog open={dialog === 'fixed'} onOpenChange={(o) => setDialog(o ? 'fixed' : null)}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4" /> Nova despesa fixa</Button>
            </DialogTrigger>
              <DialogContent>
                <DialogHeader><DialogTitle>Nova despesa fixa</DialogTitle></DialogHeader>
                <DialogForm
                  onSubmit={fixedTemplateForm.handleSubmit(async (data) => {
                    await api.post('/fixed-expense-templates', {
                      ...data,
                      paymentMethodId: data.paymentMethodId || defaultMethod,
                      budgetTemplateId: data.budgetTemplateId ?? null,
                    });
                    invalidate();
                    fixedTemplateForm.reset();
                    setDialog(null);
                  })}
                footer={<Button type="submit" className="w-full">Salvar</Button>}
              >

                  <div className="space-y-2"><Label>Nome</Label><Input placeholder="Ex: Aluguel" {...fixedTemplateForm.register('name')} /></div>
                  <EntrySuggestionSync form={fixedTemplateForm} type="fixed" fields={{ category: 'budgetTemplateId', paymentMethod: 'paymentMethodId' }} methods={methods ?? []} />
                  <div className="space-y-2"><Label>Valor padrão (R$)</Label><FormCurrencyInput control={fixedTemplateForm.control} name="defaultAmount" placeholder="0,00" /></div>
                  {methods && (
                    <PaymentMethodField
                      methods={methods ?? []}
                      value={fixedTemplateForm.watch('paymentMethodId') || defaultMethod}
                      onChange={(v) => fixedTemplateForm.setValue('paymentMethodId', v)}
                    />
                  )}
                  <CategorySelect
                  kind="expense"
                  scope={fixedTemplateForm.watch('scope') ?? 'personal'}
                  spaceId={fixedTemplateForm.watch('spaceId')}
                  value={fixedTemplateForm.watch('budgetTemplateId')}
                  onChange={(v) => fixedTemplateForm.setValue('budgetTemplateId', v)}
                />
                  <EntryExtrasFields form={fixedTemplateForm} recurring layout="inline" />
              </DialogForm>
              </DialogContent>
            </Dialog>
          {businessView && selectedSpace && (
            <TaxTemplatesDialog
              space={selectedSpace}
              existingNames={(fixed ?? []).map((t) => t.name)}
              paymentMethodId={defaultMethod}
              onCreated={invalidate}
            />
          )}
          {fixed === undefined && <ListRowsSkeleton rows={6} />}
          {fixed?.length === 0 && (
            <EmptyEntries
              message="Nenhuma despesa fixa."
              action={
                <Button variant="outline" className="h-11" onClick={() => setDialog('fixed')}>
                  <Plus className="h-4 w-4" />
                  Adicionar despesa fixa
                </Button>
              }
            />
          )}
          {fixed && fixed.length > 0 && (
            <DatedEntryList
              items={fixed}
              onReorder={(items) => reorder(['fixed-templates'], '/fixed-expense-templates/reorder', items)}
            >
              {(t) => {
                const monthEntry = fixedEntries?.find((e) => e.templateId === t.id);
                const isCredit = (monthEntry?.paymentMethod ?? t.paymentMethod)?.type === 'credit';
                const isPaid = !!monthEntry?.paidAt;

                const setPaid = async (paid: boolean) => {
                  if (!monthEntry || !selectedMonthId || paid === isPaid) return;
                  const key = ['expenses', selectedMonthId, 'fixed'] as const;
                  const previous = queryClient.getQueryData<ExpenseEntry[]>(key);
                  queryClient.setQueryData(key, withPaidAt(previous, monthEntry.id, paid));
                  try {
                    await api.patch(`/months/${selectedMonthId}/expenses/${monthEntry.id}/paid`, { paid });
                    invalidate();
                  } catch (error) {
                    queryClient.setQueryData(key, previous);
                    throw error;
                  }
                };

                return (
                  <ExpenseCardLayout
                    title={t.name}
                    meta={
                      <EntryExtrasMeta
                        entry={t}
                        recurring
                        hideDay
                        prefix={['Repete', t.paymentMethod?.name ?? monthEntry?.paymentMethod?.name]}
                      />
                    }
                    badges={
                      <>
                        {t.isSystemSeeded && <span className="text-slate-400">Sugerida</span>}
                        {t.budgetTemplate && <CategoryChip name={t.budgetTemplate.name} />}
                      </>
                    }
                    amount={
                      <SignedAmount
                        tone={expenseAmountTone(!!monthEntry && isCredit, isPaid)}
                        value={Number(monthEntry?.amount ?? t.defaultAmount)}
                      />
                    }
                    status={
                      monthEntry && isCredit ? (
                        <CreditPaymentToggle
                          isPaid={isPaid}
                          isMonthOpen={!!isMonthOpen}
                          onChange={setPaid}
                        />
                      ) : monthEntry && businessView && selectedMonth ? (
                        <DuePaymentToggle
                          isPaid={isPaid}
                          isMonthOpen={!!isMonthOpen}
                          day={monthEntry.day ?? t.day}
                          year={selectedMonth.year}
                          month={selectedMonth.month}
                          onChange={setPaid}
                        />
                      ) : null
                    }
                    actions={
                      <ItemActions
                        itemName={t.name}
                        confirmTitle="Remover despesa"
                        onEdit={() => openEdit('fixed', t)}
                        onDelete={async () => {
                          await api.delete(`/fixed-expense-templates/${t.id}`);
                          invalidate();
                        }}
                      />
                    }
                  />
                );
              }}
            </DatedEntryList>
          )}
        </TabsContent>

        <TabsContent value="parceladas" className="space-y-4 pt-4 sm:pt-5">
          {isMonthOpen && (
          <Dialog
            open={dialog === 'installment'}
            onOpenChange={(o) => {
              if (o && selectedMonth) installmentForm.setValue('purchaseDate', defaultPurchaseDate(selectedMonth, todayInSaoPaulo()));
              setDialog(o ? 'installment' : null);
            }}
          >
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4" /> Novo parcelamento</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Parcelamento no cartão</DialogTitle></DialogHeader>
              <DialogForm
                onSubmit={installmentForm.handleSubmit(async (data) => {
                  // Pela data da compra o backend calcula as parcelas pagas e o dia.
                  const { purchaseDate, ...rest } = withoutPaid(data);
                  await api.post('/installment-plans', {
                    ...rest,
                    ...(purchaseDate ? { purchaseDate } : { installmentsPaid: data.installmentsPaid }),
                    startMonthId: selectedMonthId,
                    budgetTemplateId: data.budgetTemplateId ?? null,
                  });
                  invalidate();
                  installmentForm.reset();
                  setDialog(null);
                })}
                footer={<Button type="submit" className="w-full" disabled={!installmentForm.watch('paymentMethodId') || !installmentPreviewOk}>Salvar</Button>}
              >

                <div className="space-y-2"><Label>Nome</Label><Input {...installmentForm.register('name')} /></div>
                <EntrySuggestionSync form={installmentForm} type="installment" fields={{ category: 'budgetTemplateId', paymentMethod: 'paymentMethodId' }} methods={methods ?? []} methodType="credit" />
                <div className="space-y-2"><Label>Total de parcelas</Label><Input type="number" {...installmentForm.register('totalInstallments')} /></div>
                <div className="space-y-2"><Label>Valor da parcela</Label><FormCurrencyInput control={installmentForm.control} name="installmentAmount" placeholder="0,00" /></div>
                <PurchaseDateField
                  inputProps={installmentForm.register('purchaseDate')}
                  value={installmentForm.watch('purchaseDate')}
                  totalInstallments={Number(installmentForm.watch('totalInstallments') ?? 0)}
                  screenMonth={selectedMonth}
                  card={installmentCard}
                />
                <PaymentMethodField
                  methods={methods ?? []}
                  typeFilter="credit"
                  defaultType="credit"
                  label="Cartão de crédito"
                  value={installmentForm.watch('paymentMethodId')}
                  onChange={(v) => installmentForm.setValue('paymentMethodId', v)}
                />
                <CategorySelect
                  kind="expense"
                  scope={installmentForm.watch('scope') ?? 'personal'}
                  spaceId={installmentForm.watch('spaceId')}
                  value={installmentForm.watch('budgetTemplateId')}
                  onChange={(v) => installmentForm.setValue('budgetTemplateId', v)}
                />
                <EntryExtrasFields form={installmentForm} recurring layout="inline" hideDay />
              </DialogForm>
            </DialogContent>
          </Dialog>
          )}

          {installments === undefined && <ListRowsSkeleton rows={6} />}
          {installments?.length === 0 && (
            <EmptyEntries
              message="Nenhum parcelamento."
              action={
                isMonthOpen ? (
                  <Button variant="outline" className="h-11" onClick={() => setDialog('installment')}>
                    <Plus className="h-4 w-4" />
                    Adicionar parcelamento
                  </Button>
                ) : null
              }
            />
          )}
          {installmentLists.current.length > 0 && (
            <DatedEntryList
              items={installmentLists.current}
              onReorder={(items) =>
                reorder(['installments'], '/installment-plans/reorder', mergeReorderedSubset(installments ?? [], items))
              }
            >
              {renderInstallmentPlan}
            </DatedEntryList>
          )}
          {installments && installments.length > 0 && installmentLists.current.length === 0 && (
            <EmptyEntries message="Nenhum parcelamento com parcela a pagar." />
          )}
          {installmentLists.settled.length > 0 && (
            <details className="group">
              <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium text-slate-600">
                <ChevronRight className="h-4 w-4 transition-transform group-open:rotate-90" />
                Quitados ({installmentLists.settled.length})
              </summary>
              <div className="pt-2">
                <DatedEntryList
                  items={installmentLists.settled}
                  onReorder={(items) =>
                    reorder(['installments'], '/installment-plans/reorder', mergeReorderedSubset(installments ?? [], items))
                  }
                >
                  {renderInstallmentPlan}
                </DatedEntryList>
              </div>
            </details>
          )}
        </TabsContent>

        <TabsContent value="assinaturas" className="space-y-4 pt-4 sm:pt-5">
          <Dialog open={dialog === 'subscription'} onOpenChange={(o) => setDialog(o ? 'subscription' : null)}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4" /> Nova assinatura</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Nova assinatura</DialogTitle></DialogHeader>
              <DialogForm
                onSubmit={subscriptionForm.handleSubmit(async (data) => {
                  await api.post('/subscriptions', {
                    ...data,
                    budgetTemplateId: data.budgetTemplateId ?? null,
                  });
                  invalidate();
                  subscriptionForm.reset();
                  setDialog(null);
                })}
                footer={<Button type="submit" className="w-full">Salvar</Button>}
              >

                <div className="space-y-2"><Label>Nome</Label><Input {...subscriptionForm.register('name')} /></div>
                <EntrySuggestionSync form={subscriptionForm} type="subscription" fields={{ category: 'budgetTemplateId', paymentMethod: 'paymentMethodId' }} methods={methods ?? []} />
                <div className="space-y-2"><Label>Valor mensal</Label><FormCurrencyInput control={subscriptionForm.control} name="amount" placeholder="0,00" /></div>
                <PaymentMethodField
                  methods={methods ?? []}
                  value={subscriptionForm.watch('paymentMethodId')}
                  onChange={(v) => subscriptionForm.setValue('paymentMethodId', v)}
                />
                <CategorySelect
                  kind="expense"
                  scope={subscriptionForm.watch('scope') ?? 'personal'}
                  spaceId={subscriptionForm.watch('spaceId')}
                  value={subscriptionForm.watch('budgetTemplateId')}
                  onChange={(v) => subscriptionForm.setValue('budgetTemplateId', v)}
                />
                <EntryExtrasFields form={subscriptionForm} recurring layout="inline" />
              </DialogForm>
            </DialogContent>
          </Dialog>

          {subscriptions === undefined && <ListRowsSkeleton rows={6} />}
          {subscriptions?.length === 0 && (
            <EmptyEntries
              message="Nenhuma assinatura."
              action={
                <Button variant="outline" className="h-11" onClick={() => setDialog('subscription')}>
                  <Plus className="h-4 w-4" />
                  Adicionar assinatura
                </Button>
              }
            />
          )}
          {subscriptions && subscriptions.length > 0 && (
            <DatedEntryList
              items={subscriptions.filter(
                (s) =>
                  !selectedMonth ||
                  s.subscriptionEntries?.some((e) => e.financialMonthId === selectedMonthId) ||
                  existedInMonth(s.createdAt, selectedMonth.year, selectedMonth.month),
              )}
              onReorder={(items) => reorder(['subscriptions'], '/subscriptions/reorder', items)}
            >
              {(s) => {
                const monthEntry = s.subscriptionEntries?.find((e) => e.financialMonthId === selectedMonthId);
                const isCredit = s.paymentMethod?.type === 'credit';
                const isPaid = !!monthEntry?.paidAt;

                const setPaid = async (paid: boolean) => {
                  if (!monthEntry || paid === isPaid) return;
                  const key = ['subscriptions'] as const;
                  const previous = queryClient.getQueryData<Subscription[]>(key);
                  const paidAt = paid ? new Date().toISOString() : null;
                  queryClient.setQueryData<Subscription[]>(key, (old) =>
                    old?.map((sub) =>
                      sub.id !== s.id
                        ? sub
                        : {
                            ...sub,
                            subscriptionEntries: sub.subscriptionEntries?.map((entry) =>
                              entry.id === monthEntry.id ? { ...entry, paidAt } : entry,
                            ),
                          },
                    ),
                  );
                  try {
                    await api.patch(`/subscriptions/entries/${monthEntry.id}/paid`, { paid });
                    invalidate();
                  } catch (error) {
                    queryClient.setQueryData(key, previous);
                    throw error;
                  }
                };

                return (
                  <ExpenseCardLayout
                    title={s.name}
                    meta={
                      <EntryExtrasMeta
                        entry={s}
                        recurring
                        hideDay
                        prefix={[s.paymentMethod.name, 'Mensal']}
                      />
                    }
                    badges={s.budgetTemplate ? <CategoryChip name={s.budgetTemplate.name} /> : null}
                    amount={
                      <SignedAmount
                        tone={expenseAmountTone(!!monthEntry && isCredit, isPaid)}
                        value={Number(monthEntry?.amount ?? s.amount)}
                      />
                    }
                    status={
                      monthEntry && isCredit ? (
                        <CreditPaymentToggle
                          isPaid={isPaid}
                          isMonthOpen={!!isMonthOpen}
                          onChange={setPaid}
                        />
                      ) : null
                    }
                    actions={
                      <ItemActions
                        itemName={s.name}
                        confirmTitle="Remover despesa"
                        onEdit={() => openEdit('subscription', s)}
                        onDelete={async () => {
                          await api.delete(`/subscriptions/${s.id}`);
                          invalidate();
                        }}
                      />
                    }
                  />
                );
              }}
            </DatedEntryList>
          )}
        </TabsContent>

        <TabsContent value="financiamentos" className="space-y-4 pt-4 sm:pt-5">
          <Dialog open={dialog === 'financing'} onOpenChange={(o) => setDialog(o ? 'financing' : null)}>
            <DialogTrigger asChild>
              <Button><Plus className="h-4 w-4" /> Novo financiamento</Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader><DialogTitle>Novo financiamento</DialogTitle></DialogHeader>
              <DialogForm
                onSubmit={financingForm.handleSubmit(async (data) => {
                  await api.post('/financings', data);
                  invalidate();
                  financingForm.reset();
                  setDialog(null);
                })}
                footer={<Button type="submit" className="w-full">Salvar</Button>}
              >

                <div className="space-y-2"><Label>Nome</Label><Input {...financingForm.register('name')} /></div>
                <div className="space-y-2"><Label>Valor da parcela</Label><FormCurrencyInput control={financingForm.control} name="installmentAmount" placeholder="0,00" /></div>
                <div className="space-y-2"><Label>Total de parcelas</Label><Input type="number" {...financingForm.register('totalInstallments')} /></div>
                <div className="space-y-2"><Label>Parcelas já pagas</Label><Input type="number" {...financingForm.register('installmentsPaid')} /></div>
                <div className="space-y-2"><Label>Valor pago no adiantamento</Label><FormCurrencyInput control={financingForm.control} name="earlyPaymentAmount" placeholder="0,00" /></div>
                <PaymentMethodField
                  methods={methods ?? []}
                  value={financingForm.watch('paymentMethodId')}
                  onChange={(v) => financingForm.setValue('paymentMethodId', v)}
                />
                <EntryExtrasFields form={financingForm} recurring layout="inline" />
              </DialogForm>
            </DialogContent>
          </Dialog>

          {financings === undefined && <ListRowsSkeleton rows={6} />}
          {financings?.length === 0 && (
            <EmptyEntries
              message="Nenhum financiamento."
              action={
                <Button variant="outline" className="h-11" onClick={() => setDialog('financing')}>
                  <Plus className="h-4 w-4" />
                  Adicionar financiamento
                </Button>
              }
            />
          )}
          {financings && financings.length > 0 && (
            <div className="space-y-3">
            <EntrySearchField value={financingSearch.query} onChange={financingSearch.setQuery} />
            {financingSearch.filtered.length === 0 ? (
              <EntrySearchEmpty />
            ) : (
            <SortableList
              items={financingSearch.active ? financingSearch.filtered : financings}
              sortable={!financingSearch.active}
              onReorder={(items) => reorder(['financings'], '/financings/reorder', items)}
            >
              {(f, dragHandle) => {
                const monthEntries = [...(f.financingEntries?.filter((e) => e.financialMonthId === selectedMonthId) ?? [])]
                  .sort((a, b) => a.installmentNumber - b.installmentNumber);
                const monthTotal = monthEntries.reduce((sum, e) => sum + Number(e.amount), 0);

                return (
                <ExpenseCardLayout
                  dragHandle={dragHandle}
                  title={f.name}
                  meta={
                    <EntryExtrasMeta
                      entry={f}
                      recurring
                      prefix={[f.paymentMethod?.name, `${f.installmentsPaid} de ${f.totalInstallments}`]}
                    />
                  }
                  amount={
                    <SignedAmount
                      tone="expense"
                      value={Number(f.installmentAmount)}
                      suffix={<span className="ml-0.5 text-xs font-medium text-slate-400">/mês</span>}
                    />
                  }
                  actions={
                    <ItemActions
                      itemName={f.name}
                      confirmTitle="Remover despesa"
                      onEdit={() => openEdit('financing', f)}
                      onDelete={async () => {
                        await api.delete(`/financings/${f.id}`);
                        invalidate();
                      }}
                    />
                  }
                >
                  {f.active && f.installmentsPaid < f.totalInstallments - (f.anticipatedInstallments ?? 0) && selectedMonthId && isMonthOpen && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-10 w-full sm:h-9 sm:w-auto"
                      onClick={async () => {
                        await api.post(`/financings/${f.id}/pay-ahead`, { installmentsToPay: 1, monthId: selectedMonthId });
                        invalidate();
                      }}
                    >
                      {f.seriesStartYear ? 'Antecipar a última parcela' : 'Adiantar 1 parcela'}
                    </Button>
                  )}
                  {monthEntries.length > 0 && (
                    <details className="text-xs text-slate-500">
                      <summary className="cursor-pointer">
                        {monthEntries.length} {monthEntries.length === 1 ? 'parcela' : 'parcelas'} neste mês · {formatCurrency(monthTotal)}
                      </summary>
                      <div className="mt-2 space-y-1">
                      {monthEntries.map((entry) => {
                        const cancellable = isMonthOpen && canCancelFinancingEntry(entry, f);
                        return (
                          <div key={entry.id} className="flex min-h-9 items-center justify-between gap-2">
                            <span className="min-w-0 truncate">
                              Parcela {entry.installmentNumber} — {formatCurrency(Number(entry.amount))}
                              {f.seriesStartYear && entry.installmentNumber > f.totalInstallments - (f.anticipatedInstallments ?? 0) ? (
                                <span className="ml-1">antecipada</span>
                              ) : (
                                entry.discountApplied && <span className="ml-1">adiantamento</span>
                              )}
                            </span>
                            {cancellable && (
                              <Button
                                size="sm"
                                variant="ghost"
                                className="h-7 shrink-0 px-2 text-red-500 hover:text-red-600"
                                onClick={async () => {
                                  await api.delete(`/financings/${f.id}/entries/${entry.id}`);
                                  invalidate();
                                }}
                              >
                                Cancelar
                              </Button>
                            )}
                          </div>
                        );
                      })}
                      </div>
                    </details>
                  )}
                </ExpenseCardLayout>
                );
              }}
            </SortableList>
            )}
            </div>
          )}
        </TabsContent>

        <TabsContent value="cartoes" className="space-y-4 pt-4 sm:pt-5">
          {expenseTab === 'cartoes' && <CardBillsTab monthId={selectedMonthId} />}
        </TabsContent>
      </Tabs>

      <Dialog open={!!editTarget} onOpenChange={(open) => !open && setEditTarget(null)}>
        <DialogContent>
          <DialogHeader><DialogTitle>Editar despesa</DialogTitle></DialogHeader>

          {editTarget?.type === 'one_off' && (
            <OneOffExpenseForm
              form={expenseForm}
              methods={methods ?? []}
              defaultMethod={defaultMethod}
              suggest={false}
              submitLabel="Salvar alterações"
              onSubmit={async (data) => {
                await api.patch(`/months/${selectedMonthId}/expenses/${editTarget.id}`, {
                  ...data,
                  paymentMethodId: data.paymentMethodId || defaultMethod,
                  budgetTemplateId: data.budgetTemplateId ?? null,
                });
                invalidate();
                setEditTarget(null);
              }}
            />
          )}

          {editTarget?.type === 'fixed' && (
            <DialogForm
              onSubmit={fixedTemplateForm.handleSubmit(async (data) => {
                await api.patch(`/fixed-expense-templates/${editTarget.id}`, {
                  ...data,
                  paymentMethodId: data.paymentMethodId || defaultMethod,
                  budgetTemplateId: data.budgetTemplateId ?? null,
                  monthId: selectedMonthId,
                  applyTo,
                });
                invalidate();
                setEditTarget(null);
              })}
                footer={<Button type="submit" className="w-full">Salvar alterações</Button>}
              >

              <div className="space-y-2"><Label>Nome</Label><Input {...fixedTemplateForm.register('name')} /></div>
              <div className="space-y-2"><Label>Valor (R$)</Label><FormCurrencyInput control={fixedTemplateForm.control} name="defaultAmount" placeholder="0,00" /></div>
              <ApplyToField label="Aplicar a mudança a" value={applyTo} onChange={setApplyTo} />
              <PaymentMethodField
                methods={methods ?? []}
                value={fixedTemplateForm.watch('paymentMethodId') || defaultMethod}
                onChange={(v) => fixedTemplateForm.setValue('paymentMethodId', v)}
              />
              <CategorySelect
                  kind="expense"
                  scope={fixedTemplateForm.watch('scope') ?? 'personal'}
                  spaceId={fixedTemplateForm.watch('spaceId')}
                  value={fixedTemplateForm.watch('budgetTemplateId')}
                  onChange={(v) => fixedTemplateForm.setValue('budgetTemplateId', v)}
                />
              <EntryExtrasFields form={fixedTemplateForm} recurring layout="inline" />
              </DialogForm>
          )}

          {editTarget?.type === 'installment' && (
            <DialogForm
              onSubmit={installmentForm.handleSubmit(async (data) => {
                const { purchaseDate, ...rest } = withoutPaid(data);
                await api.patch(`/installment-plans/${editTarget.id}`, {
                  ...rest,
                  ...(purchaseDate ? { purchaseDate } : {}),
                  budgetTemplateId: data.budgetTemplateId ?? null,
                  monthId: selectedMonthId,
                  applyTo,
                });
                invalidate();
                setEditTarget(null);
              })}
                footer={<Button type="submit" className="w-full" disabled={!installmentForm.watch('paymentMethodId') || (!!installmentForm.watch('purchaseDate') && installmentForm.watch('purchaseDate') !== editedInstallment?.purchaseDate && !installmentPreviewOk)}>Salvar alterações</Button>}
              >

              <div className="space-y-2"><Label>Nome</Label><Input {...installmentForm.register('name')} /></div>
              <div className="space-y-2"><Label>Total de parcelas</Label><Input type="number" {...installmentForm.register('totalInstallments')} /></div>
              <div className="space-y-2"><Label>Valor da parcela</Label><FormCurrencyInput control={installmentForm.control} name="installmentAmount" placeholder="0,00" /></div>
              {amountEdited(installmentForm.watch('installmentAmount'), editStartAmount) && (
                <ApplyToField value={applyTo} onChange={setApplyTo} />
              )}
              <PurchaseDateField
                inputProps={installmentForm.register('purchaseDate')}
                value={installmentForm.watch('purchaseDate')}
                totalInstallments={Number(installmentForm.watch('totalInstallments') ?? 0) - (editedInstallment?.anticipatedInstallments ?? 0)}
                screenMonth={selectedMonth}
                card={installmentCard}
                hint={
                  editedInstallment?.seriesStartYear && editedInstallment.seriesStartMonth
                    ? `Início em ${monthShortLabel({ year: editedInstallment.seriesStartYear, month: editedInstallment.seriesStartMonth })}. Informe a data da compra para o app calcular o dia e as faturas.`
                    : 'Informe a data da compra para o app calcular a parcela do mês e as faturas.'
                }
              />
              {!installmentForm.watch('purchaseDate') && (
                <PaidInstallmentsNote paid={Number(installmentForm.watch('installmentsPaid') ?? 0)} />
              )}
              <PaymentMethodField
                methods={methods ?? []}
                typeFilter="credit"
                defaultType="credit"
                label="Cartão de crédito"
                value={installmentForm.watch('paymentMethodId')}
                onChange={(v) => installmentForm.setValue('paymentMethodId', v)}
              />
              <CategorySelect
                  kind="expense"
                  scope={installmentForm.watch('scope') ?? 'personal'}
                  spaceId={installmentForm.watch('spaceId')}
                  value={installmentForm.watch('budgetTemplateId')}
                  onChange={(v) => installmentForm.setValue('budgetTemplateId', v)}
                />
              <EntryExtrasFields form={installmentForm} recurring layout="inline" hideDay={!!installmentForm.watch('purchaseDate')} />
              </DialogForm>
          )}

          {editTarget?.type === 'subscription' && (
            <DialogForm
              onSubmit={subscriptionForm.handleSubmit(async (data) => {
                await api.patch(`/subscriptions/${editTarget.id}`, {
                  ...data,
                  budgetTemplateId: data.budgetTemplateId ?? null,
                  monthId: selectedMonthId,
                  applyTo,
                });
                invalidate();
                setEditTarget(null);
              })}
                footer={<Button type="submit" className="w-full">Salvar alterações</Button>}
              >

              <div className="space-y-2"><Label>Nome</Label><Input {...subscriptionForm.register('name')} /></div>
              <div className="space-y-2"><Label>Valor mensal</Label><FormCurrencyInput control={subscriptionForm.control} name="amount" placeholder="0,00" /></div>
              {amountEdited(subscriptionForm.watch('amount'), editStartAmount) && (
                <ApplyToField value={applyTo} onChange={setApplyTo} />
              )}
              <PaymentMethodField
                methods={methods ?? []}
                value={subscriptionForm.watch('paymentMethodId')}
                onChange={(v) => subscriptionForm.setValue('paymentMethodId', v)}
              />
              <CategorySelect
                  kind="expense"
                  scope={subscriptionForm.watch('scope') ?? 'personal'}
                  spaceId={subscriptionForm.watch('spaceId')}
                  value={subscriptionForm.watch('budgetTemplateId')}
                  onChange={(v) => subscriptionForm.setValue('budgetTemplateId', v)}
                />
              <EntryExtrasFields form={subscriptionForm} recurring layout="inline" />
              </DialogForm>
          )}

          {editTarget?.type === 'financing' && (
            <DialogForm
              onSubmit={financingForm.handleSubmit(async (data) => {
                await api.patch(`/financings/${editTarget.id}`, withoutPaid(data));
                invalidate();
                setEditTarget(null);
              })}
                footer={<Button type="submit" className="w-full">Salvar alterações</Button>}
              >

              <div className="space-y-2"><Label>Nome</Label><Input {...financingForm.register('name')} /></div>
              <div className="space-y-2"><Label>Valor da parcela</Label><FormCurrencyInput control={financingForm.control} name="installmentAmount" placeholder="0,00" /></div>
              <div className="space-y-2"><Label>Total de parcelas</Label><Input type="number" {...financingForm.register('totalInstallments')} /></div>
              <PaidInstallmentsNote paid={Number(financingForm.watch('installmentsPaid') ?? 0)} />
              <div className="space-y-2"><Label>Valor pago no adiantamento</Label><FormCurrencyInput control={financingForm.control} name="earlyPaymentAmount" placeholder="0,00" /></div>
              <PaymentMethodField
                methods={methods ?? []}
                value={financingForm.watch('paymentMethodId')}
                onChange={(v) => financingForm.setValue('paymentMethodId', v)}
              />
              <EntryExtrasFields form={financingForm} recurring layout="inline" />
              </DialogForm>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
