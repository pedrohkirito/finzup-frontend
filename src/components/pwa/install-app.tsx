'use client';

import { useState, useSyncExternalStore } from 'react';
import { CheckCircle2, Download, Smartphone, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { promptInstall, useInstallPlatform } from '@/lib/pwa';
import { IosInstallSheet, IosShareIcon } from '@/components/pwa/ios-install-sheet';
import { haptic } from '@/lib/haptics';

const DISMISS_KEY = 'finzup-install-dismissed';
const dismissListeners = new Set<() => void>();

function readDismissed() {
  try {
    return localStorage.getItem(DISMISS_KEY) === '1';
  } catch {
    return false;
  }
}

function subscribeDismissed(listener: () => void) {
  dismissListeners.add(listener);
  return () => dismissListeners.delete(listener);
}

function dismissBanner() {
  try {
    localStorage.setItem(DISMISS_KEY, '1');
  } catch {
    // sem localStorage: não há como lembrar a escolha
  }
  dismissListeners.forEach((listener) => listener());
}

/** Botão "Instalar app": no Android abre o diálogo nativo; no iOS, o passo a passo visual. */
function InstallButton({ platform, size }: { platform: 'android' | 'ios'; size?: 'sm' }) {
  const [iosOpen, setIosOpen] = useState(false);
  return (
    <>
      <Button
        size={size}
        onClick={() => {
          haptic();
          if (platform === 'android') void promptInstall();
          else setIosOpen(true);
        }}
      >
        <Download className="h-4 w-4" aria-hidden />
        Instalar app
      </Button>
      {platform === 'ios' && <IosInstallSheet open={iosOpen} onOpenChange={setIosOpen} />}
    </>
  );
}

/** Card em Configurações: instalar a Finzup na tela inicial. */
export function InstallAppCard() {
  const platform = useInstallPlatform();

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2.5 text-base">
          <div className="icon-chip bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
            <Smartphone className="h-4 w-4" aria-hidden />
          </div>
          Instalar a Finzup
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {platform === 'installed' ? (
          <p className="flex items-center gap-2 text-sm text-brand-green-700 dark:text-brand-green-300">
            <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden />
            A Finzup já está instalada neste aparelho.
          </p>
        ) : (
          <>
            <p className="text-sm text-slate-600 dark:text-slate-400">
              Abra a Finzup pela tela inicial, em tela cheia, com atalhos para lançar uma despesa ou receita.
            </p>
            {(platform === 'android' || platform === 'ios') && <InstallButton platform={platform} />}
            {platform === 'unsupported' && (
              <p className="text-sm text-slate-500 dark:text-slate-400">
                No celular, abra a Finzup no Chrome (Android) ou no Safari (iPhone) para instalar.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * Aviso no dashboard, só no celular, que some quando dispensado ou instalado.
 * No iOS fica no topo e em destaque (lá não existe convite do sistema); no Android, discreto no fim.
 */
export function InstallAppBanner({ position }: { position: 'top' | 'bottom' }) {
  const platform = useInstallPlatform();
  const dismissed = useSyncExternalStore(subscribeDismissed, readDismissed, () => true);

  if (dismissed || (platform !== 'android' && platform !== 'ios')) return null;
  if ((platform === 'ios') !== (position === 'top')) return null;
  const highlight = platform === 'ios';

  return (
    <Card
      className={
        highlight
          ? 'relative overflow-hidden border-brand-500/50 bg-gradient-to-br from-brand-50 to-white p-4 md:hidden dark:border-brand-400/40 dark:from-brand-500/15 dark:to-transparent'
          : 'relative p-4 md:hidden'
      }
    >
      <button
        type="button"
        onClick={dismissBanner}
        aria-label="Dispensar"
        className="absolute right-1 top-1 flex h-11 w-11 items-center justify-center rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200"
      >
        <X className="h-4 w-4" aria-hidden />
      </button>
      <div className="flex items-start gap-3 pr-8">
        <div className="icon-chip shrink-0 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300">
          {highlight ? <IosShareIcon className="h-4 w-4" /> : <Smartphone className="h-4 w-4" aria-hidden />}
        </div>
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-semibold">{highlight ? 'Use a Finzup como app' : 'Instalar a Finzup'}</p>
          <p className="text-sm text-slate-600 dark:text-slate-400">
            {highlight ? 'Ícone na tela inicial, tela cheia e lançamento rápido.' : 'Abra pela tela inicial, em tela cheia.'}
          </p>
          <InstallButton platform={platform} size="sm" />
        </div>
      </div>
    </Card>
  );
}
