/**
 * Espaço escolhido no topo do app (pessoal, consolidado ou uma empresa), lembrado no navegador.
 * Sem escolha salva, o padrão é o espaço pessoal: o consolidado só vale quando o usuário o escolhe.

 * Fica fora do React para o `api.ts` mandar o header X-Finzup-Space em toda requisição.
 */
import type { SpaceSelection } from '@/types';

const STORAGE_KEY = 'finzup:space';
export const SPACE_STORAGE_KEY = STORAGE_KEY;
export const SPACE_CHANGE_EVENT = 'finzup:space-change';
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function readSpaceSelection(): SpaceSelection {
  if (typeof window === 'undefined') return 'personal';
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored === 'all') return 'all';
    return stored && UUID_RE.test(stored) ? stored : 'personal';
  } catch {
    return 'personal';
  }
}

export function writeSpaceSelection(value: SpaceSelection) {
  try {
    if (value === 'personal') localStorage.removeItem(STORAGE_KEY);
    else localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // sem localStorage: a escolha vale só até recarregar
  }
  window.dispatchEvent(new Event(SPACE_CHANGE_EVENT));
}

export function subscribeSpaceSelection(onChange: () => void) {
  window.addEventListener(SPACE_CHANGE_EVENT, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(SPACE_CHANGE_EVENT, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** Header para a API: sempre explícito ("personal", "all" ou o id da empresa), para nunca cair no consolidado sem querer. */
export function spaceHeader(): Record<string, string> {
  return { 'X-Finzup-Space': readSpaceSelection() };
}
