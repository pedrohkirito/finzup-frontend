'use client';

import { useEffect, useRef, useState } from 'react';
import { haptic, hasScrolledAncestor, prefersReducedMotion } from '@/lib/haptics';

const MOBILE_QUERY = '(max-width: 639px)';
const SPRING_BACK = 'transform 380ms cubic-bezier(0.34, 1.4, 0.64, 1)';
const CLOSE_MS = 200;

/**
 * Arrastar para baixo fecha a folha do diálogo no celular (só toque).
 * Começa pela alça/cabeçalho ou de qualquer ponto quando a área rolável está no topo.
 * Fecha passando do limite ou com velocidade; senão volta com mola.
 * Se o usuário já digitou algo no diálogo, não fecha arrastando (só resiste e volta), para não perder dados.
 */
export function useSheetDrag(enabled: boolean) {
  const [node, setNode] = useState<HTMLDivElement | null>(null);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!node || !enabled) return;
    const s = { startY: 0, startX: 0, lastY: 0, lastT: 0, velocity: 0, tracking: false, dragging: false, armed: false, dirty: false };

    const setOffset = (offset: number, transition: string) => {
      node.style.transition = transition;
      node.style.transform = offset ? `translateY(${offset}px)` : '';
      const overlay = overlayRef.current;
      if (overlay) {
        overlay.style.transition = transition ? 'opacity 200ms ease-out' : 'none';
        overlay.style.opacity = offset ? String(Math.max(0, 1 - offset / node.offsetHeight)) : '';
      }
    };

    const markDirty = () => {
      s.dirty = true;
    };

    const onStart = (e: TouchEvent) => {
      s.tracking = false;
      if (e.touches.length !== 1 || !window.matchMedia(MOBILE_QUERY).matches) return;
      const target = e.target instanceof Element ? e.target : null;
      if (!target || target.closest('input, textarea, select, [contenteditable], [data-no-sheet-drag]')) return;
      const fromHandle = !!target.closest('[data-sheet-handle]');
      if (!fromHandle && hasScrolledAncestor(target, node)) return;
      s.startY = s.lastY = e.touches[0].clientY;
      s.startX = e.touches[0].clientX;
      s.lastT = performance.now();
      s.velocity = 0;
      s.tracking = true;
      s.dragging = false;
      s.armed = false;
    };

    const onMove = (e: TouchEvent) => {
      if (!s.tracking) return;
      const y = e.touches[0].clientY;
      const dy = y - s.startY;
      const dx = e.touches[0].clientX - s.startX;
      if (!s.dragging) {
        if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return;
        if (dy <= 0 || Math.abs(dx) > Math.abs(dy)) {
          s.tracking = false;
          return;
        }
        s.dragging = true;
      }
      if (e.cancelable) e.preventDefault();
      const now = performance.now();
      s.velocity = (y - s.lastY) / Math.max(1, now - s.lastT);
      s.lastY = y;
      s.lastT = now;
      const offset = s.dirty ? Math.min(60, Math.max(0, dy) * 0.25) : Math.max(0, dy);
      const armed = !s.dirty && offset > threshold();
      if (armed !== s.armed && armed) haptic();
      s.armed = armed;
      setOffset(offset, 'none');
    };

    const threshold = () => Math.min(140, node.offsetHeight * 0.3);

    const onEnd = () => {
      if (!s.tracking) return;
      s.tracking = false;
      if (!s.dragging) return;
      s.dragging = false;
      const dy = s.lastY - s.startY;
      const shouldClose = !s.dirty && (dy > threshold() || (s.velocity > 0.6 && dy > 30));
      if (!shouldClose) {
        setOffset(0, prefersReducedMotion() ? 'none' : SPRING_BACK);
        return;
      }
      const duration = prefersReducedMotion() ? 0 : CLOSE_MS;
      setOffset(node.offsetHeight + 24, `transform ${duration}ms ease-out`);
      window.setTimeout(() => {
        // A folha já saiu da tela: fecha sem a animação de saída para não "voltar" e sair de novo.
        node.style.animation = 'none';
        if (overlayRef.current) overlayRef.current.style.animation = 'none';
        closeRef.current?.click();
      }, duration);
    };

    node.addEventListener('input', markDirty, true);
    node.addEventListener('change', markDirty, true);
    node.addEventListener('touchstart', onStart, { passive: true });
    node.addEventListener('touchmove', onMove, { passive: false });
    node.addEventListener('touchend', onEnd);
    node.addEventListener('touchcancel', onEnd);
    return () => {
      node.removeEventListener('input', markDirty, true);
      node.removeEventListener('change', markDirty, true);
      node.removeEventListener('touchstart', onStart);
      node.removeEventListener('touchmove', onMove);
      node.removeEventListener('touchend', onEnd);
      node.removeEventListener('touchcancel', onEnd);
    };
  }, [node, enabled]);

  return { contentRef: setNode, overlayRef, closeRef };
}
