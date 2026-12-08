/** Atalhos do app instalado (?novo=...) que chegam sem sessão: guardados para abrir depois do login. */

const PENDING_LAUNCH_KEY = 'finzup-pending-launch';

/** Guarda o destino de um atalho (?novo=...) para reabrir depois do login. */
export function rememberPendingLaunch() {
  if (typeof window === 'undefined') return;
  const { pathname, search } = window.location;
  if (!pathname.startsWith('/dashboard') || !new URLSearchParams(search).has('novo')) return;
  try {
    sessionStorage.setItem(PENDING_LAUNCH_KEY, pathname + search);
  } catch {
    // sem sessionStorage: o atalho abre só o app
  }
}

/** Lê e apaga o destino pendente de um atalho. Só aceita caminhos internos do dashboard. */
export function takePendingLaunch(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const target = sessionStorage.getItem(PENDING_LAUNCH_KEY);
    sessionStorage.removeItem(PENDING_LAUNCH_KEY);
    return target && target.startsWith('/dashboard') && !target.startsWith('//') ? target : null;
  } catch {
    return null;
  }
}
