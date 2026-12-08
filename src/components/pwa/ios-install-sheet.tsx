'use client';

import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { getIosBrowser, isIpad, type IosBrowser } from '@/lib/pwa';

/** Ícone "Compartilhar" do Safari: quadrado com seta para cima. */
export function IosShareIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      <path d="M12 3v12" />
      <path d="M8 7l4-4 4 4" />
      <path d="M8.5 10H6.5A1.5 1.5 0 0 0 5 11.5v8A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5v-8a1.5 1.5 0 0 0-1.5-1.5h-2" />
    </svg>
  );
}

/** Ícone "Adicionar à Tela de Início": quadrado arredondado com "+". */
export function IosAddIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" className={className} aria-hidden>
      <rect x="3.5" y="3.5" width="17" height="17" rx="4" />
      <path d="M12 8v8M8 12h8" />
    </svg>
  );
}

function shareHint(browser: IosBrowser, ipad: boolean) {
  switch (browser) {
    case 'safari':
      return ipad
        ? 'Fica no topo, ao lado do endereço.'
        : 'Fica na barra de baixo. Se não aparecer, toque em ••• e depois em Compartilhar.';
    case 'chrome':
      return 'No Chrome, fica no topo, ao lado do endereço.';
    case 'edge':
      return 'No Edge, toque no menu ••• embaixo e depois em Compartilhar.';
    case 'firefox':
      return 'No Firefox, toque no menu ☰ e depois em Compartilhar.';
    default:
      return 'Procure o botão Compartilhar no menu do navegador.';
  }
}

function Step({ n, icon, title, hint }: { n: number; icon: React.ReactNode; title: React.ReactNode; hint?: string }) {
  return (
    <li className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white/70 p-3 dark:border-white/10 dark:bg-white/[0.04]">
      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-brand-600 text-xs font-bold text-white dark:bg-brand-500">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold">{title}</p>
        {hint && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{hint}</p>}
      </div>
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-[#0a84ff] dark:bg-white/[0.08]">
        {icon}
      </span>
    </li>
  );
}

/**
 * Passo a passo visual para instalar no iPhone/iPad. O iOS não deixa instalar por código,
 * então mostramos onde tocar, com uma seta animada apontando para o botão Compartilhar.
 */
export function IosInstallSheet({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const [browser] = useState(getIosBrowser);
  const [ipad] = useState(isIpad);
  const inApp = browser === 'in-app';
  // Arrow: Safari no iPhone → barra de baixo; iPad e Chrome → topo. Nos outros, o menu varia.
  const arrow: 'top' | 'bottom' | null =
    inApp ? null : browser === 'safari' ? (ipad ? 'top' : 'bottom') : browser === 'chrome' ? 'top' : browser === 'edge' ? 'bottom' : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className={cn(arrow === 'bottom' && 'max-sm:inset-x-3 max-sm:bottom-20 max-sm:rounded-b-3xl', 'sm:max-w-sm')}>
        <DialogHeader>
          <DialogTitle>Instalar a Finzup</DialogTitle>
          <DialogDescription>
            {inApp
              ? 'Este navegador de dentro do app não instala. Abra finzup.com.br no Safari e siga os passos.'
              : 'Em dois toques ela fica na tela inicial, abrindo em tela cheia como um app.'}
          </DialogDescription>
        </DialogHeader>
        <ol className="space-y-2">
          <Step n={1} icon={<IosShareIcon className="h-6 w-6" />} title={<>Toque em Compartilhar</>} hint={inApp ? 'No Safari.' : shareHint(browser, ipad)} />
          <Step
            n={2}
            icon={<IosAddIcon className="h-6 w-6" />}
            title={<>Escolha “Adicionar à Tela de Início”</>}
            hint="Role a lista para baixo se não aparecer de cara. Depois toque em Adicionar."
          />
        </ol>
        {browser !== 'safari' && !inApp && (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Fora do Safari isso funciona a partir do iOS 16.4. Se a opção não aparecer, abra finzup.com.br no Safari.
          </p>
        )}
        <Button variant="outline" onClick={() => onOpenChange(false)}>
          Entendi
        </Button>
      </DialogContent>
      {open && arrow && typeof document !== 'undefined' &&
        createPortal(
          <div
            aria-hidden
            className={cn(
              'pointer-events-none fixed z-[60] flex text-brand-500 drop-shadow-lg',
              arrow === 'bottom'
                ? 'inset-x-0 bottom-[max(0.75rem,env(safe-area-inset-bottom,0px))] justify-center'
                : 'right-6 top-[max(0.75rem,env(safe-area-inset-top,0px))]',
            )}
          >
            {arrow === 'bottom' ? (
              <ArrowDown className="h-12 w-12 animate-bounce motion-reduce:animate-none" strokeWidth={2.5} />
            ) : (
              <ArrowUp className="h-12 w-12 animate-bounce motion-reduce:animate-none" strokeWidth={2.5} />
            )}
          </div>,
          document.body,
        )}
    </Dialog>
  );
}
