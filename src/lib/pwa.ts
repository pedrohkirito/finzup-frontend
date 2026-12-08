'use client';

import { useSyncExternalStore } from 'react';

/** Evento do Chrome/Android que permite abrir o diálogo de instalação quando o usuário pedir. */
type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

export type InstallPlatform = 'installed' | 'android' | 'ios' | 'unsupported';

let deferredPrompt: BeforeInstallPromptEvent | null = null;
let installed = false;
let listening = false;
const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

function isStandalone() {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIos() {
  if (typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent;
  // iPadOS se apresenta como Mac; o toque denuncia.
  return /iPad|iPhone|iPod/.test(ua) || (ua.includes('Macintosh') && navigator.maxTouchPoints > 1);
}

/** Começa a ouvir o pedido de instalação. Chamado cedo (no layout raiz), porque o evento dispara uma vez só. */
export function listenForInstallPrompt() {
  if (listening || typeof window === 'undefined') return;
  listening = true;
  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredPrompt = event as BeforeInstallPromptEvent;
    notify();
  });
  window.addEventListener('appinstalled', () => {
    installed = true;
    deferredPrompt = null;
    notify();
  });
}

function getPlatform(): InstallPlatform {
  if (installed || isStandalone()) return 'installed';
  if (deferredPrompt) return 'android';
  if (isIos()) return 'ios';
  return 'unsupported';
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Como a Finzup pode ser instalada neste aparelho. No servidor, sempre "unsupported". */
export function useInstallPlatform(): InstallPlatform {
  return useSyncExternalStore(subscribe, getPlatform, () => 'unsupported');
}

/** Abre o diálogo nativo de instalação (Android/Chrome). Retorna true se o usuário aceitou. */
export async function promptInstall() {
  const event = deferredPrompt;
  if (!event) return false;
  deferredPrompt = null;
  await event.prompt();
  const { outcome } = await event.userChoice;
  notify();
  return outcome === 'accepted';
}
