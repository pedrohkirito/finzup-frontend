/**
 * Modo "ocultar valores": esconde os valores em R$ da tela (uso na rua).
 * A escolha fica no localStorage do aparelho/navegador e é lida no carregamento
 * do módulo, antes do primeiro render com dados, para os valores não piscarem.
 */
const STORAGE_KEY = 'finzup:ocultar-valores';

export const HIDDEN_CURRENCY = 'R$ ••••';

function readStored(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.localStorage.getItem(STORAGE_KEY) === '1';
  } catch {
    return false;
  }
}

let hidden = readStored();
const listeners = new Set<() => void>();

export function areValuesHidden(): boolean {
  return hidden;
}

export function setValuesHidden(next: boolean): void {
  if (next === hidden) return;
  hidden = next;
  try {
    if (next) window.localStorage.setItem(STORAGE_KEY, '1');
    else window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Modo privado sem storage: vale só nesta sessão.
  }
  listeners.forEach((listener) => listener());
}

export function subscribeValuesHidden(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY) return;
    const next = event.newValue === '1';
    if (next === hidden) return;
    hidden = next;
    listener();
  };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}
