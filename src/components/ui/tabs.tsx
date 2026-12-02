'use client';

import { useEffect, useRef, useState } from 'react';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import { cn } from '@/lib/utils';
import { scrollAreaVariants } from '@/components/ui/scroll-area';

export const Tabs = TabsPrimitive.Root;

function useHorizontalFade(ref: React.RefObject<HTMLDivElement | null>) {
  const [fade, setFade] = useState({ left: false, right: false });

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => {
      const { scrollLeft, scrollWidth, clientWidth } = el;
      setFade({
        left: scrollLeft > 2,
        right: scrollLeft + clientWidth < scrollWidth - 2,
      });
    };
    update();
    el.addEventListener('scroll', update, { passive: true });
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => {
      el.removeEventListener('scroll', update);
      ro.disconnect();
    };
  }, [ref]);

  return fade;
}

export function TabsList({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.List>) {
  const ref = useRef<HTMLDivElement>(null);
  const fade = useHorizontalFade(ref);

  return (
    <div className="relative min-w-0 w-full sm:w-auto">
      <TabsPrimitive.List
        ref={ref}
        className={cn(
          scrollAreaVariants({ variant: 'none', orientation: 'horizontal' }),
          'inline-flex h-auto w-full items-center justify-start gap-1 rounded-xl bg-slate-100 p-1 text-slate-500 sm:w-auto sm:justify-center dark:border dark:border-white/[0.08] dark:bg-white/[0.05] dark:backdrop-blur-xl',
          className,
        )}
        {...props}
      />
      {fade.left && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 left-0 w-8 rounded-l-xl bg-gradient-to-r from-slate-100 dark:from-[#0b1220] sm:hidden"
        />
      )}
      {fade.right && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-y-0 right-0 w-8 rounded-r-xl bg-gradient-to-l from-slate-100 dark:from-[#0b1220] sm:hidden"
        />
      )}
    </div>
  );
}

export function TabsTrigger({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        'inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center whitespace-nowrap rounded-lg px-3 py-2 text-sm md:min-h-0 font-medium ring-offset-white transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 disabled:pointer-events-none disabled:opacity-50 hover:bg-white/60 hover:text-slate-700 data-[state=active]:bg-brand-50 data-[state=active]:text-brand-800 data-[state=active]:shadow-sm dark:hover:bg-white/[0.06] dark:hover:text-slate-200 dark:data-[state=active]:bg-brand-500/15 dark:data-[state=active]:text-brand-300 dark:data-[state=active]:shadow-none',
        className,
      )}
      {...props}
    />
  );
}

export function TabsContent({ className, ...props }: React.ComponentProps<typeof TabsPrimitive.Content>) {
  return <TabsPrimitive.Content className={cn('mt-4 focus-visible:outline-none', className)} {...props} />;
}
