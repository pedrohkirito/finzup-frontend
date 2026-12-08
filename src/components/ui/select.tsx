'use client';

import * as SelectPrimitive from '@radix-ui/react-select';
import { Check, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';
import { glassSurfaceClassName } from '@/lib/glass';

export const Select = SelectPrimitive.Root;
export const SelectValue = SelectPrimitive.Value;

export function SelectTrigger({ className, children, ...props }: React.ComponentProps<typeof SelectPrimitive.Trigger>) {
  return (
    <SelectPrimitive.Trigger
      className={cn(
        'flex h-11 w-full cursor-pointer md:h-10 items-center justify-between rounded-lg border border-slate-200 bg-white px-3 py-2 text-base focus:outline-none md:text-sm focus:ring-2 focus:ring-emerald-500 dark:border-white/10 dark:bg-white/[0.05] dark:backdrop-blur-md dark:focus:ring-emerald-400/70',
        className,
      )}
      {...props}
    >
      {children}
      <SelectPrimitive.Icon asChild>
        <ChevronDown className="h-4 w-4 opacity-50" />
      </SelectPrimitive.Icon>
    </SelectPrimitive.Trigger>
  );
}

/**
 * Lista sempre ancorada embaixo (ou em cima) do gatilho, no modo "popper".
 * O modo padrão do Radix ("item-aligned") reposiciona e estica a lista enquanto ela rola,
 * o que fazia a lista pular de lugar e travar a rolagem, principalmente dentro dos modais.
 * A altura é limitada ao espaço livre na tela; só a lista rola, sem arrastar a página.
 */
export function SelectContent({
  className,
  children,
  position = 'popper',
  sideOffset = 4,
  collisionPadding = 8,
  ...props
}: React.ComponentProps<typeof SelectPrimitive.Content>) {
  const isPopper = position === 'popper';
  return (
    <SelectPrimitive.Portal>
      <SelectPrimitive.Content
        position={position}
        sideOffset={isPopper ? sideOffset : undefined}
        collisionPadding={isPopper ? collisionPadding : undefined}
        className={cn(
          'z-50 flex flex-col overflow-hidden rounded-xl',
          isPopper &&
            'max-h-[min(var(--radix-select-content-available-height,18rem),18rem)] min-w-[var(--radix-select-trigger-width)] origin-[var(--radix-select-content-transform-origin)]',
          glassSurfaceClassName,
          className,
        )}
        {...props}
      >
        <SelectPrimitive.Viewport className="min-h-0 overscroll-contain p-1 scrollbar-thin [-webkit-overflow-scrolling:touch]">
          {children}
        </SelectPrimitive.Viewport>
      </SelectPrimitive.Content>
    </SelectPrimitive.Portal>
  );
}

export function SelectItem({ className, children, ...props }: React.ComponentProps<typeof SelectPrimitive.Item>) {
  return (
    <SelectPrimitive.Item
      className={cn(
        'relative flex w-full cursor-pointer select-none items-center rounded-md py-1.5 pl-8 pr-2 text-sm outline-none focus:bg-slate-100 data-[disabled]:pointer-events-none data-[disabled]:opacity-50 dark:focus:bg-white/[0.07]',
        className,
      )}
      {...props}
    >
      <span className="absolute left-2 flex h-3.5 w-3.5 items-center justify-center">
        <SelectPrimitive.ItemIndicator>
          <Check className="h-4 w-4" />
        </SelectPrimitive.ItemIndicator>
      </span>
      <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
    </SelectPrimitive.Item>
  );
}
