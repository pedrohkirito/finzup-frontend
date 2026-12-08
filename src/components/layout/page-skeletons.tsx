import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { cn } from '@/lib/utils';

export function LoadingRegion({
  className,
  children,
  label = 'Carregando',
}: {
  className?: string;
  children: React.ReactNode;
  label?: string;
}) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className={className}>
      <span className="sr-only">{label}</span>
      {children}
    </div>
  );
}

export function PageHeaderSkeleton({
  withAction = false,
  className,
}: {
  withAction?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0 space-y-2">
        <Skeleton className="h-7 w-48 sm:h-8 sm:w-56" />
        <Skeleton className="h-4 w-72 max-w-full" />
      </div>
      {withAction ? <Skeleton className="h-11 w-full sm:h-9 sm:w-36" /> : null}
    </div>
  );
}

export function KpiCardsSkeleton({ count = 4, className }: { count?: number; className?: string }) {
  return (
    <div className={cn('grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4', className)}>
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} className="p-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-9 rounded-xl" />
            <Skeleton className="h-4 w-20" />
          </div>
          <Skeleton className="mt-4 h-7 w-28" />
          <Skeleton className="mt-2 h-3 w-16" />
        </Card>
      ))}
    </div>
  );
}

export function ChartCardSkeleton({ className, height = 'h-56' }: { className?: string; height?: string }) {
  return (
    <Card className={cn('p-4 sm:p-5', className)}>
      <Skeleton className="h-4 w-32" />
      <Skeleton className={cn('mt-4 w-full rounded-xl', height)} />
    </Card>
  );
}

export function ListRowsSkeleton({
  rows = 6,
  withMedia = true,
  className,
}: {
  rows?: number;
  withMedia?: boolean;
  className?: string;
}) {
  return (
    <div
      className={cn(
        'divide-y divide-slate-100 overflow-hidden rounded-[1.25rem] border border-slate-200/70 bg-white dark:divide-white/[0.06] dark:border-white/10 dark:bg-white/[0.05]',
        className,
      )}
    >
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex min-h-[64px] items-center gap-3 px-4 py-3">
          {withMedia ? <Skeleton className="h-10 w-10 shrink-0 rounded-xl" /> : null}
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-2/5 max-w-[12rem]" />
            <Skeleton className="h-3 w-1/4 max-w-[8rem]" />
          </div>
          <Skeleton className="h-4 w-16 shrink-0" />
        </div>
      ))}
    </div>
  );
}

const categoryCardClass =
  'flex h-full flex-col rounded-2xl border border-slate-200/70 bg-white p-4 shadow-[0_1px_2px_rgba(15,23,42,0.04)] dark:border-white/10 dark:bg-white/[0.05] dark:shadow-none';

export function CategoryCardSkeleton() {
  return (
    <div className={categoryCardClass}>
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1 space-y-2">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-5 w-16 rounded-full" />
        </div>
        <Skeleton className="h-16 w-16 shrink-0 rounded-full" />
      </div>
      <div className="mt-4 space-y-2">
        <Skeleton className="h-3 w-10" />
        <Skeleton className="h-6 w-24" />
        <Skeleton className="h-3 w-28" />
      </div>
      <div className="mt-auto flex gap-1.5 pt-3">
        <Skeleton className="h-6 w-24 rounded-full" />
        <Skeleton className="h-6 w-24 rounded-full" />
      </div>
    </div>
  );
}

export function CategoryGridSkeleton({ count = 6 }: { count?: number }) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
      {Array.from({ length: count }, (_, i) => (
        <CategoryCardSkeleton key={i} />
      ))}
    </div>
  );
}

export function DialogBodySkeleton({ rows = 3 }: { rows?: number }) {
  return (
    <LoadingRegion className="space-y-3 py-1" label="Carregando">
      {Array.from({ length: rows }, (_, i) => (
        <Skeleton key={i} className={cn('h-4', i === 0 ? 'w-3/4' : 'w-full')} />
      ))}
      <Skeleton className="h-24 w-full rounded-xl" />
    </LoadingRegion>
  );
}

export function DashboardHomeSkeleton() {
  return (
    <LoadingRegion className="space-y-6" label="Carregando o resumo do mês">
      <PageHeaderSkeleton withAction />
      <KpiCardsSkeleton count={4} />
      <Card className="p-4 sm:p-5">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="mt-3 h-2 w-full rounded-full" />
        <div className="mt-4 flex justify-between gap-3">
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-6 w-24" />
        </div>
      </Card>
      <div className="space-y-3">
        <Skeleton className="h-4 w-28" />
        <CategoryGridSkeleton />
      </div>
    </LoadingRegion>
  );
}

export function CashFlowPageSkeleton() {
  return (
    <LoadingRegion className="space-y-6" label="Carregando o fluxo de caixa">
      <PageHeaderSkeleton withAction />
      <Card className="p-5 sm:p-6">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-3 h-10 w-48" />
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      </Card>
      <ChartCardSkeleton height="h-52" />
      <ListRowsSkeleton rows={8} withMedia={false} />
    </LoadingRegion>
  );
}

export function EntriesPageSkeleton({ withTabs = false }: { withTabs?: boolean }) {
  return (
    <LoadingRegion className="space-y-6" label="Carregando lançamentos">
      <PageHeaderSkeleton withAction />
      {withTabs ? <Skeleton className="h-11 w-full rounded-xl" /> : null}
      <ListRowsSkeleton rows={7} />
    </LoadingRegion>
  );
}

export function CategoriesPageSkeleton() {
  return (
    <LoadingRegion className="space-y-6" label="Carregando categorias">
      <div className="grid gap-4 lg:grid-cols-2 lg:items-stretch">
        <ChartCardSkeleton className="h-full" height="h-48" />
        <ChartCardSkeleton className="h-full" height="h-48" />
      </div>
      <Skeleton className="h-4 w-32" />
      <CategoryGridSkeleton count={6} />
    </LoadingRegion>
  );
}

export function ReportsPageSkeleton() {
  return (
    <LoadingRegion className="space-y-6" label="Carregando relatórios">
      <PageHeaderSkeleton withAction />
      <KpiCardsSkeleton count={4} />
      <div className="grid gap-3 md:grid-cols-2">
        <ChartCardSkeleton />
        <ChartCardSkeleton />
      </div>
      <Card className="p-4">
        <Skeleton className="h-4 w-48" />
        <div className="mt-4 grid gap-6 md:grid-cols-2">
          <Skeleton className="h-56 w-full rounded-xl" />
          <Skeleton className="h-56 w-full rounded-xl" />
        </div>
      </Card>
    </LoadingRegion>
  );
}

export function PlanningPageSkeleton() {
  return (
    <LoadingRegion className="space-y-6" label="Carregando planejamento">
      <PageHeaderSkeleton />
      <Skeleton className="h-11 w-full max-w-md rounded-xl" />
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCardSkeleton height="h-64" />
        <Card className="space-y-3 p-5">
          {Array.from({ length: 5 }, (_, i) => (
            <Skeleton key={i} className="h-10 w-full rounded-xl" />
          ))}
        </Card>
      </div>
    </LoadingRegion>
  );
}

export function MethodPageSkeleton() {
  return (
    <LoadingRegion className="mx-auto max-w-3xl space-y-6" label="Carregando o método">
      <PageHeaderSkeleton withAction />
      <Card className="space-y-4 p-5">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="flex gap-3">
            <Skeleton className="h-9 w-9 shrink-0 rounded-full" />
            <div className="min-w-0 flex-1 space-y-2">
              <Skeleton className="h-4 w-40" />
              <Skeleton className="h-3 w-full" />
            </div>
          </div>
        ))}
      </Card>
    </LoadingRegion>
  );
}

export function PlansCatalogSkeleton({ count = 3 }: { count?: number }) {
  return (
    <LoadingRegion className="grid gap-4 md:grid-cols-3" label="Carregando planos">
      {Array.from({ length: count }, (_, i) => (
        <Card key={i} className="space-y-4 p-6">
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-4 w-full" />
          <Skeleton className="h-4 w-5/6" />
          <Skeleton className="h-11 w-full rounded-xl" />
        </Card>
      ))}
    </LoadingRegion>
  );
}

export function PlansPageSkeleton() {
  return (
    <div className="space-y-6">
      <PageHeaderSkeleton />
      <PlansCatalogSkeleton />
    </div>
  );
}

export function InvestmentsPageSkeleton() {
  return (
    <LoadingRegion className="space-y-6" label="Carregando investimentos">
      <PageHeaderSkeleton />
      <Skeleton className="h-24 w-full rounded-[1.25rem]" />
      <Skeleton className="h-10 w-full rounded-xl" />
      <ListRowsSkeleton rows={5} />
    </LoadingRegion>
  );
}

export function OwnerPanelSkeleton() {
  return (
    <LoadingRegion className="space-y-5" label="Carregando o painel do dono">
      <Card className="p-5 sm:p-6">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="mt-3 h-10 w-48" />
      </Card>
      <KpiCardsSkeleton count={4} />
      <div className="grid gap-4 lg:grid-cols-2">
        <ChartCardSkeleton />
        <ListRowsSkeleton rows={5} />
      </div>
    </LoadingRegion>
  );
}

export function ProLaborePageSkeleton() {
  return (
    <LoadingRegion className="space-y-6" label="Carregando o pró-labore">
      <Card className="p-5 sm:p-6">
        <Skeleton className="h-4 w-32" />
        <Skeleton className="mt-3 h-10 w-40" />
      </Card>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="space-y-3 p-5">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-full" />
          <Skeleton className="h-11 w-32" />
        </Card>
        <ListRowsSkeleton rows={5} />
      </div>
    </LoadingRegion>
  );
}

export function EmpresasPageSkeleton() {
  return (
    <LoadingRegion className="space-y-6" label="Carregando empresas">
      <Card className="p-5">
        <Skeleton className="mb-4 h-5 w-36" />
        <ListRowsSkeleton rows={3} className="border-0 shadow-none" />
      </Card>
      <Card className="space-y-3 p-5">
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-40" />
      </Card>
    </LoadingRegion>
  );
}

export function InternoPageSkeleton() {
  return (
    <LoadingRegion className="space-y-6" label="Carregando o painel interno">
      <KpiCardsSkeleton count={4} />
      <Card className="p-5">
        <Skeleton className="mb-4 h-5 w-40" />
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      </Card>
      <ListRowsSkeleton rows={6} />
    </LoadingRegion>
  );
}

export function OpenFinanceListSkeleton() {
  return (
    <LoadingRegion className="space-y-3" label="Carregando conexões">
      {Array.from({ length: 3 }, (_, i) => (
        <Card key={i} className="flex items-center gap-3 p-4">
          <Skeleton className="h-10 w-10 rounded-xl" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-40" />
            <Skeleton className="h-3 w-24" />
          </div>
          <Skeleton className="h-9 w-24 rounded-lg" />
        </Card>
      ))}
    </LoadingRegion>
  );
}

export function ImportHistorySkeleton() {
  return (
    <LoadingRegion label="Carregando extratos">
      <ListRowsSkeleton rows={4} />
    </LoadingRegion>
  );
}

export function CategoryDetailSkeleton() {
  return (
    <LoadingRegion className="space-y-5" label="Carregando a categoria">
      <div className="flex items-center gap-3">
        <Skeleton className="h-10 w-10 rounded-xl" />
        <div className="space-y-2">
          <Skeleton className="h-5 w-40" />
          <Skeleton className="h-3 w-24" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        {Array.from({ length: 3 }, (_, i) => (
          <Card key={i} className="p-4">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="mt-2 h-6 w-24" />
          </Card>
        ))}
      </div>
      <ChartCardSkeleton height="h-48" />
      <ListRowsSkeleton rows={4} />
    </LoadingRegion>
  );
}

export function CltSavedListSkeleton() {
  return (
    <LoadingRegion label="Carregando simulações">
      <ListRowsSkeleton rows={3} className="border-0 bg-transparent dark:bg-transparent" />
    </LoadingRegion>
  );
}

export function AppShellSkeleton() {
  return (
    <LoadingRegion
      className="relative flex min-h-screen bg-[#f3f6f8] bg-app-glow dark:bg-[#020618]"
      label="Carregando a conta"
    >
      <div className="hidden w-60 shrink-0 border-r border-slate-200/80 bg-white px-3 py-4 dark:border-white/[0.08] dark:bg-white/[0.03] md:block">
        <Skeleton className="mb-6 h-8 w-28" />
        <div className="space-y-2">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-9 w-full rounded-lg" />
          ))}
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="border-b border-slate-200/80 px-3 py-3 md:px-6 dark:border-white/[0.08]">
          <div className="flex items-center justify-end gap-2">
            <Skeleton className="h-11 w-36 md:h-8" />
            <Skeleton className="h-11 w-28 md:h-8" />
            <Skeleton className="h-11 w-11 rounded-full md:h-8 md:w-8" />
          </div>
        </div>
        <div className="p-4 md:p-8">
          <div className="space-y-6">
            <PageHeaderSkeleton withAction />
            <KpiCardsSkeleton count={4} />
            <ListRowsSkeleton rows={5} />
          </div>
        </div>
      </div>
    </LoadingRegion>
  );
}

export function AuthScreenSkeleton({ className }: { className?: string }) {
  return (
    <LoadingRegion className={cn('flex justify-center py-8', className)} label="Carregando">
      <div className="w-full max-w-sm space-y-4">
        <Skeleton className="h-7 w-40" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-11 w-full rounded-xl" />
        <Skeleton className="h-11 w-full rounded-xl" />
      </div>
    </LoadingRegion>
  );
}

export function CheckoutPageSkeleton({ className }: { className?: string }) {
  return (
    <LoadingRegion className={cn('mx-auto max-w-5xl space-y-8 px-4 py-10', className)} label="Carregando">
      <PageHeaderSkeleton />
      <PlansCatalogSkeleton />
    </LoadingRegion>
  );
}
