'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { cn } from '@/lib/utils';
import { glassOverlayClassName, glassSurfaceClassName } from '@/lib/glass';
import { scrollAreaVariants } from '@/components/ui/scroll-area';
import { useSheetDrag } from '@/components/ui/use-sheet-drag';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;

/**
 * Área rolável dentro do diálogo: sangra até as bordas e devolve o mesmo padding do diálogo,
 * para o conteúdo ficar alinhado ao cabeçalho, simétrico dos dois lados e sem cortar foco/sombra.
 */
export const dialogBleedClassName =
  '-mx-5 -my-1 overflow-y-auto overflow-x-hidden px-5 py-1 scrollbar-thin sm:-mx-6 sm:px-6';

export function DialogContent({
  className,
  children,
  dragToClose = true,
  ...props
}: Omit<React.ComponentProps<typeof DialogPrimitive.Content>, 'ref'> & {
  /** No celular, arrastar a folha para baixo fecha o diálogo. Desligue em fluxos que não podem ser interrompidos. */
  dragToClose?: boolean;
}) {
  const { contentRef, overlayRef, closeRef } = useSheetDrag(dragToClose);
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay ref={overlayRef} data-sheet-overlay className={cn('fixed inset-0 z-50', glassOverlayClassName)} />
      <DialogPrimitive.Content
        ref={contentRef}
        data-sheet
        aria-describedby={undefined}
        className={cn(
          'fixed z-50 flex max-h-[min(92dvh,100%)] flex-col gap-4 overflow-hidden p-5',
          // Celular: folha que sobe de baixo. Desktop: diálogo centralizado, como antes.
          'inset-x-0 bottom-0 top-auto w-full max-w-none translate-x-0 translate-y-0 rounded-t-3xl rounded-b-none pb-[max(1.25rem,env(safe-area-inset-bottom,0px))]',
          'sm:inset-x-auto sm:bottom-auto sm:left-[50%] sm:right-auto sm:top-[50%] sm:w-[calc(100%-2rem)] sm:max-h-[min(85dvh,100%)] sm:max-w-lg sm:translate-x-[-50%] sm:translate-y-[-50%] sm:rounded-xl sm:p-6 sm:pb-6',
          glassSurfaceClassName,
          className,
        )}
        {...props}
      >
        {/* Alça da folha (celular): área de toque maior que a barrinha, de onde o arraste sempre começa. */}
        <div data-sheet-handle className="-mx-5 -mt-3 mb-1 flex shrink-0 touch-none justify-center pb-1 pt-3 sm:hidden">
          <div className="h-1 w-10 rounded-full bg-slate-300 dark:bg-white/20" />
        </div>
        {/*
          O corpo ocupa a largura toda do diálogo (inclusive o padding) e nunca rola na horizontal.
          O padding (lateral e 4px em cima/embaixo) fica dentro da área rolável, então anéis de foco,
          sombras e o rodapé que sangra até a borda não são cortados.
        */}
        <div className={cn('flex min-h-0 min-w-0 flex-1 flex-col', dialogBleedClassName, 'has-[[data-dialog-form]]:overflow-hidden')}>
          {children}
        </div>
        <DialogPrimitive.Close ref={closeRef} className="absolute right-2 top-2 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full opacity-70 transition-opacity hover:bg-slate-100 hover:opacity-100 sm:right-4 sm:top-4 sm:h-8 sm:w-8 dark:hover:bg-white/[0.08]">
          <X className="h-4 w-4" />
          <span className="sr-only">Fechar</span>
        </DialogPrimitive.Close>
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogHeader({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div data-sheet-handle className={cn('flex shrink-0 flex-col space-y-1.5 pr-10 text-center sm:pr-8 sm:text-left', className)} {...props} />;
}

export function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title className={cn('text-lg font-semibold', className)} {...props} />;
}

export function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return <DialogPrimitive.Description className={cn('text-sm text-slate-500 dark:text-slate-400', className)} {...props} />;
}

export function DialogFooter({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(
        '-mx-5 flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 bg-white/95 px-5 py-3 sm:-mx-6 sm:flex-row sm:justify-end sm:px-6 dark:border-white/[0.08] dark:bg-[#020618]/90',
        className,
      )}
      {...props}
    />
  );
}

/**
 * Formulário de diálogo com o botão de enviar fixo no rodapé (no celular, visível enquanto os campos rolam).
 */
export function DialogForm({
  className,
  children,
  footer,
  ...props
}: React.ComponentProps<'form'> & { footer: React.ReactNode }) {
  return (
    <form
      data-dialog-form
      {...props}
      // Ocupa a largura toda do corpo; os campos recebem o padding do diálogo dentro da área rolável.
      className={cn('-mx-5 -my-1 flex min-h-0 flex-1 flex-col overflow-hidden sm:-mx-6', className)}
    >
      <div className={cn('min-h-0 flex-1 space-y-4 px-5 py-1 sm:px-6', scrollAreaVariants({ orientation: 'vertical' }))}>
        {children}
      </div>
      <DialogFooter className="mx-0 sm:mx-0">{footer}</DialogFooter>
    </form>
  );
}
