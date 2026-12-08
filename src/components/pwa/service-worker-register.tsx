'use client';

import { useEffect } from 'react';
import { listenForInstallPrompt } from '@/lib/pwa';

// O pedido de instalação dispara uma vez só, logo no carregamento: ouvir já ao carregar o módulo.
if (typeof window !== 'undefined') listenForInstallPrompt();

/** Registra o service worker (só em produção) e começa a ouvir o pedido de instalação do PWA. */
export function ServiceWorkerRegister() {
  useEffect(() => {
    listenForInstallPrompt();
    if (process.env.NODE_ENV !== 'production' || !('serviceWorker' in navigator)) return;
    navigator.serviceWorker.register('/sw.js', { scope: '/', updateViaCache: 'none' }).catch(() => {
      // sem service worker o app funciona igual, só não tem a página offline
    });
  }, []);
  return null;
}
