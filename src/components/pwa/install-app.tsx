'use client';

import { useSyncExternalStore } from 'react';
import { CheckCircle2, Download, PlusSquare, Share, Smartphone, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { promptInstall, useInstallPlatform } from '@/lib/pwa';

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

/** Passo a passo do iOS: o Safari não tem botão de instalar, só "Adicionar à Tela de Início". */
function IosSteps() {
  return (
    <ol className="space-y-1.5 text-sm text-slate-600 dark:text-slate-300">
      <li className="flex items-center gap-2">
        <Share className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden />
        No Safari, toque em <strong className="font-semibold">Compartilhar</strong>
      </li>
      <li className="flex items-center gap-2">
        <PlusSquare className="h-4 w-4 shrink-0 text-brand-600 dark:text-brand-300" aria-hidden />
        Escolha <strong className="font-semibold">Adicionar à Tela de Início</strong>
      </li>
    </ol>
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
            {platform === 'android' && (
              <Button onClick={() => void promptInstall()}>
                <Download className="h-4 w-4" aria-hidden />
                Instalar
              </Button>
            )}
            {platform === 'ios' && <IosSteps />}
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

/** Aviso discreto no dashboard, só no celular, que some quando dispensado ou instalado. */
export function InstallAppBanner() {
  const platform = useInstallPlatform();
  const dismissed = useSyncExternalStore(subscribeDismissed, readDismissed, () => true);

  if (dismissed || (platform !== 'android' && platform !== 'ios')) return null;

  return (
    <Card className="relative p-4 md:hidden">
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
          <Smartphone className="h-4 w-4" aria-hidden />
        </div>
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-semibold">Instalar a Finzup</p>
          {platform === 'android' ? (
            <>
              <p className="text-sm text-slate-600 dark:text-slate-400">Abra pela tela inicial, em tela cheia.</p>
              <Button size="sm" onClick={() => void promptInstall()}>
                <Download className="h-4 w-4" aria-hidden />
                Instalar
              </Button>
            </>
          ) : (
            <IosSteps />
          )}
        </div>
      </div>
    </Card>
  );
}
