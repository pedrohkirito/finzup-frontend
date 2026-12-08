'use client';

import { useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { cn } from '@/lib/utils';
import { haptic, hasScrolledAncestor } from '@/lib/haptics';

const THRESHOLD = 72;
const MAX_PULL = 120;
const RESISTANCE = 0.5;

/**
 * Puxar para atualizar (só toque): no topo da página, arrastar para baixo recarrega os dados
 * da tela (as consultas ativas), sem recarregar a página. Não age com modal aberto nem fora do topo.
 */
export function PullToRefresh() {
  const queryClient = useQueryClient();
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const [dragging, setDragging] = useState(false);
  const state = useRef({ startY: 0, startX: 0, active: false, decided: false, armed: false, pull: 0, busy: false });

  useEffect(() => {
    // Desliga o puxar-para-atualizar nativo do navegador; o nosso faz o mesmo sem recarregar a página.
    const root = document.documentElement;
    const previous = root.style.overscrollBehaviorY;
    root.style.overscrollBehaviorY = 'contain';

    const s = state.current;
    const blocked = (target: EventTarget | null) =>
      s.busy ||
      window.scrollY > 0 ||
      !!document.querySelector('[role="dialog"], [role="alertdialog"], [data-radix-popper-content-wrapper]') ||
      (target instanceof Element && !!target.closest('[data-no-pull-refresh], input, textarea, select')) ||
      hasScrolledAncestor(target, document.body);

    const onStart = (e: TouchEvent) => {
      s.active = false;
      s.decided = false;
      if (e.touches.length !== 1 || blocked(e.target)) return;
      s.startY = e.touches[0].clientY;
      s.startX = e.touches[0].clientX;
      s.active = true;
    };

    const onMove = (e: TouchEvent) => {
      if (!s.active) return;
      const dy = e.touches[0].clientY - s.startY;
      const dx = e.touches[0].clientX - s.startX;
      if (!s.decided) {
        if (Math.abs(dy) < 6 && Math.abs(dx) < 6) return;
        // Só vale se o gesto começou para baixo e mais vertical que horizontal.
        if (dy <= 0 || Math.abs(dx) > Math.abs(dy) || window.scrollY > 0) {
          s.active = false;
          return;
        }
        s.decided = true;
        setDragging(true);
      }
      const next = Math.min(MAX_PULL, Math.max(0, dy * RESISTANCE));
      if (e.cancelable) e.preventDefault();
      const armed = next >= THRESHOLD;
      if (armed && !s.armed) haptic();
      s.armed = armed;
      s.pull = next;
      setPull(next);
    };

    const onEnd = async () => {
      if (!s.active) return;
      s.active = false;
      setDragging(false);
      const shouldRefresh = s.decided && s.armed;
      s.armed = false;
      s.decided = false;
      if (!shouldRefresh) {
        setPull(0);
        return;
      }
      s.busy = true;
      setRefreshing(true);
      setPull(THRESHOLD * 0.75);
      try {
        await Promise.all([
          queryClient.invalidateQueries(),
          new Promise((resolve) => setTimeout(resolve, 450)),
        ]);
      } finally {
        s.busy = false;
        setRefreshing(false);
        setPull(0);
      }
    };

    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    window.addEventListener('touchcancel', onEnd);
    return () => {
      root.style.overscrollBehaviorY = previous;
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onEnd);
    };
  }, [queryClient]);

  const progress = Math.min(1, pull / THRESHOLD);

  return (
    <div
      aria-hidden={!refreshing}
      role="status"
      className="pointer-events-none fixed inset-x-0 z-40 flex justify-center md:hidden"
      style={{ top: 'calc(env(safe-area-inset-top, 0px) + 3.5rem)' }}
    >
      <span className="sr-only">{refreshing ? 'Atualizando' : ''}</span>
      <div
        className={cn(
          'flex h-10 w-10 items-center justify-center rounded-full border border-slate-200 bg-white shadow-md dark:border-white/10 dark:bg-slate-900',
          !dragging && 'transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none',
        )}
        style={{
          opacity: pull > 4 || refreshing ? Math.max(0.35, progress) : 0,
          transform: `translateY(${pull - 24}px) scale(${0.6 + progress * 0.4})`,
        }}
      >
        <RefreshCw
          className={cn('h-5 w-5 text-brand-600 dark:text-brand-300', refreshing && 'animate-spin')}
          style={refreshing ? undefined : { transform: `rotate(${progress * 270}deg)` }}
        />
      </div>
    </div>
  );
}
