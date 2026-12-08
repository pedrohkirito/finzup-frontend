/** Vibração curta onde existe (Android). No iOS e no desktop não faz nada. */
export function haptic(ms = 10) {
  if (typeof navigator === 'undefined' || typeof navigator.vibrate !== 'function') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  try {
    navigator.vibrate(ms);
  } catch {
    // alguns navegadores bloqueiam sem gesto do usuário
  }
}

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** Algum elemento rolável entre o alvo e o limite (exclusivo) já saiu do topo? */
export function hasScrolledAncestor(target: EventTarget | null, boundary: Element | null) {
  let el = target instanceof Element ? target : null;
  while (el && el !== boundary) {
    if (el.scrollTop > 0) return true;
    el = el.parentElement;
  }
  return false;
}
