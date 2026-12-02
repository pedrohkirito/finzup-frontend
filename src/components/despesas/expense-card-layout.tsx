'use client';

import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { useEntryDragHandle } from '@/components/finance/entry-drag-handle';

type ExpenseCardLayoutProps = {
  dragHandle?: ReactNode;
  title: string;
  badges?: ReactNode;
  meta?: ReactNode;
  amount: ReactNode;
  progress?: {
    value?: number;
    className?: string;
    label?: ReactNode;
  };
  status?: ReactNode;
  actions?: ReactNode;
  children?: ReactNode;
};

export function EntryList({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        'divide-y divide-slate-100 overflow-hidden rounded-[1.25rem] border border-slate-200/70 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_rgba(15,23,42,0.05)] dark:divide-white/[0.06] dark:border-white/10 dark:bg-white/[0.05] dark:shadow-none',
        className,
      )}
    >
      {children}
    </div>
  );
}

export function ExpenseCardLayout({
  dragHandle,
  title,
  badges,
  meta,
  amount,
  progress,
  status,
  actions,
  children,
}: ExpenseCardLayoutProps) {
  const detail = meta || badges || progress?.label;
  const handle = dragHandle ?? useEntryDragHandle();

  return (
    <div className="group px-3.5 py-3">
      <div className="flex items-start gap-2">
        {handle}
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <p className="min-w-0 truncate text-sm font-medium text-slate-900 dark:text-white">{title}</p>
            <div className="shrink-0 text-sm font-semibold tabular-nums">{amount}</div>
          </div>
          {(detail || status || actions) && (
            <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 sm:flex-nowrap">
              {detail && (
                <div className="flex min-w-0 flex-auto flex-wrap items-center gap-x-1.5 text-xs sm:flex-1 text-slate-500 dark:text-slate-400">
                  {meta}
                  {badges}
                  {progress?.label}
                </div>
              )}
              <div className="ml-auto flex shrink-0 items-center gap-1">
                {status}
                {actions && (
                  <div className="sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                    {actions}
                  </div>
                )}
              </div>
            </div>
          )}
          {children && <div className="mt-2">{children}</div>}
        </div>
      </div>
    </div>
  );
}
