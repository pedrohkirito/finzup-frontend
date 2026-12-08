'use client';

import { useEffect, useRef } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { haptic, prefersReducedMotion } from '@/lib/haptics';

/** Telas principais, na ordem do arraste lateral (barra inferior primeiro, depois o menu). */
const SCREEN_ORDER = [
  '/dashboard',
  '/dashboard/lancamentos',
  '/dashboard/relatorios',
  '/dashboard/fluxo',
  '/dashboard/patrimonio',
  '/dashboard/categorias',
  '/dashboard/planejamento',
  '/dashboard/investimentos',
  '/dashboard/caixinhas',
];
/** Rotas que contam como uma das telas acima. */
const SCREEN_ALIASES: Record<string, string> = {
  '/dashboard/despesas': '/dashboard/lancamentos',
  '/dashboard/receitas': '/dashboard/lancamentos',
};

const EDGE = 24;
const MIN_DISTANCE = 70;
const MIN_FLICK_DISTANCE = 30;
const MIN_VELOCITY = 0.4; // px/ms
const MOBILE_QUERY = '(max-width: 767px)';
const BLOCKING_UI = '[role="dialog"], [role="alertdialog"], [data-radix-popper-content-wrapper]';
const IGNORED_TARGETS =
  'input, textarea, select, [contenteditable], [role="slider"], canvas, .recharts-wrapper, [aria-roledescription="sortable"], [data-no-swipe]';

function isVisible(el: Element) {
  return (el as HTMLElement).offsetParent !== null;
}

/** Algum ancestral rola na horizontal (carrossel, tabela larga, faixa de abas)? */
function insideHorizontalScroller(target: Element) {
  let el: Element | null = target;
  while (el && el !== document.body) {
    if (el.scrollWidth > el.clientWidth + 2) {
      const overflow = getComputedStyle(el).overflowX;
      if (overflow === 'auto' || overflow === 'scroll') return true;
    }
    el = el.parentElement;
  }
  return false;
}

function tabsOf(tablist: Element) {
  return Array.from(tablist.querySelectorAll<HTMLElement>('[role="tab"]')).filter(
    (tab) => tab.closest('[role="tablist"]') === tablist && !tab.hasAttribute('disabled') && isVisible(tab),
  );
}

/** Raiz do Radix Tabs (onde ficam a lista e os painéis), se a lista for do Radix. */
function radixRoot(tablist: Element) {
  return tablist.parentElement?.closest('[data-orientation]:not([role])') ?? null;
}

function activePanel(tablist: Element): HTMLElement | null {
  const root = radixRoot(tablist);
  if (!root) return null;
  const panels = Array.from(root.querySelectorAll<HTMLElement>('[role="tabpanel"][data-state="active"]'));
  return panels.find((panel) => radixRoot(panel) === root) ?? null;
}

/**
 * Abas candidatas para o gesto, da mais interna para a mais externa:
 * as dos painéis que contêm o toque e, depois, as listas que aparecem antes dele na página.
 */
function candidateTablists(target: Element, page: Element) {
  const result: Element[] = [];
  let panel = target.closest('[role="tabpanel"]');
  while (panel) {
    const root = radixRoot(panel);
    const list = root && Array.from(root.querySelectorAll('[role="tablist"]')).find((l) => radixRoot(l) === root);
    if (list && !result.includes(list)) result.push(list);
    panel = panel.parentElement?.closest('[role="tabpanel"]') ?? null;
  }
  const lists = Array.from(page.querySelectorAll('[role="tablist"]')).reverse();
  for (const list of lists) {
    if (result.includes(list) || !isVisible(list) || list.closest('[data-no-swipe]')) continue;
    const precedes = !!(list.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) || list.contains(target);
    if (precedes) result.push(list);
  }
  return result.filter((list) => tabsOf(list).length > 1);
}

type Move =
  | { kind: 'tab'; tab: HTMLElement; panel: HTMLElement | null }
  | { kind: 'screen'; href: string };

function findMove(target: Element, page: Element, dir: 1 | -1, pathname: string): Move | null {
  for (const list of candidateTablists(target, page)) {
    const tabs = tabsOf(list);
    const index = tabs.findIndex((tab) => tab.getAttribute('aria-selected') === 'true');
    if (index < 0) continue;
    const next = tabs[index + dir];
    if (next) return { kind: 'tab', tab: next, panel: activePanel(list) };
  }
  const screen = SCREEN_ALIASES[pathname] ?? pathname;
  const index = SCREEN_ORDER.indexOf(screen);
  if (index < 0) return null;
  const href = SCREEN_ORDER[index + dir];
  return href ? { kind: 'screen', href } : null;
}

/** Ativa a aba como um toque faria (o Radix troca no mousedown; as abas próprias, no click). */
function activateTab(tab: HTMLElement) {
  tab.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, button: 0 }));
  tab.click();
  tab.scrollIntoView({ inline: 'nearest', block: 'nearest' });
}

function slideIn(el: Element | null, dir: 1 | -1) {
  if (!el || prefersReducedMotion()) return;
  el.animate(
    [
      { transform: `translateX(${dir * 48}px)`, opacity: 0 },
      { transform: 'translateX(0)', opacity: 1 },
    ],
    { duration: 220, easing: 'cubic-bezier(0.32, 0.72, 0, 1)' },
  );
}

/**
 * Arrastar para o lado (só toque, celular): troca de aba nas telas com abas e, sem aba
 * para onde ir, passa para a tela vizinha. O conteúdo acompanha o dedo e desliza para o lado.
 */
export function SwipeNavigation() {
  const router = useRouter();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  const pendingScreen = useRef<1 | -1 | null>(null);

  // Depois de trocar de tela pelo gesto, a tela nova entra deslizando do lado certo.
  useEffect(() => {
    pathRef.current = pathname;
    const dir = pendingScreen.current;
    if (dir === null) return;
    pendingScreen.current = null;
    requestAnimationFrame(() => slideIn(document.querySelector('[data-swipe-page]'), dir));
  }, [pathname]);

  useEffect(() => {
    const s = {
      tracking: false,
      decided: false,
      startX: 0,
      startY: 0,
      startT: 0,
      dx: 0,
      target: null as Element | null,
      el: null as HTMLElement | null,
      move: null as Move | null,
      dir: 0 as 0 | 1 | -1,
    };

    const page = () => document.querySelector<HTMLElement>('[data-swipe-page]');

    const reset = (animate: boolean) => {
      const el = s.el;
      s.el = null;
      if (!el) return;
      if (animate && !prefersReducedMotion() && s.dx !== 0) {
        el.animate([{ transform: el.style.transform || 'none' }, { transform: 'translateX(0)' }], {
          duration: 260,
          easing: 'cubic-bezier(0.34, 1.4, 0.64, 1)',
        });
      }
      el.style.transform = '';
      el.style.opacity = '';
    };

    const onStart = (e: TouchEvent) => {
      s.tracking = false;
      if (e.touches.length !== 1 || !window.matchMedia(MOBILE_QUERY).matches) return;
      const touch = e.touches[0];
      const target = e.target instanceof Element ? e.target : null;
      const root = page();
      if (!target || !root || !root.contains(target)) return;
      if (touch.clientX < EDGE || touch.clientX > window.innerWidth - EDGE) return;
      if (document.querySelector(BLOCKING_UI) || target.closest(IGNORED_TARGETS) || insideHorizontalScroller(target)) return;
      Object.assign(s, { tracking: true, decided: false, startX: touch.clientX, startY: touch.clientY, startT: performance.now(), dx: 0, target, move: null, dir: 0 });
    };

    const onMove = (e: TouchEvent) => {
      if (!s.tracking) return;
      const dx = e.touches[0].clientX - s.startX;
      const dy = e.touches[0].clientY - s.startY;
      if (!s.decided) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        // Só gesto claramente horizontal; o vertical fica com a rolagem e o puxar para atualizar.
        if (Math.abs(dx) < Math.abs(dy) * 1.5) {
          s.tracking = false;
          return;
        }
        s.decided = true;
      }
      if (e.cancelable) e.preventDefault();
      const dir: 1 | -1 = dx < 0 ? 1 : -1;
      if (dir !== s.dir) {
        s.dir = dir;
        const root = page();
        s.move = s.target && root ? findMove(s.target, root, dir, pathRef.current) : null;
        if (s.el) {
          s.el.style.transform = '';
          s.el.style.opacity = '';
        }
        s.el = s.move?.kind === 'tab' && s.move.panel ? s.move.panel : root;
      }
      s.dx = dx;
      if (!s.el || prefersReducedMotion()) return;
      // Acompanha o dedo; sem destino, só resiste um pouco.
      const offset = s.move ? Math.max(-90, Math.min(90, dx * 0.4)) : dx * 0.08;
      s.el.style.transform = `translateX(${offset}px)`;
      s.el.style.opacity = s.move ? String(1 - Math.min(0.35, Math.abs(offset) / 260)) : '';
    };

    const onEnd = () => {
      if (!s.tracking) return;
      s.tracking = false;
      if (!s.decided) return;
      const dt = Math.max(1, performance.now() - s.startT);
      const distance = Math.abs(s.dx);
      const commit = !!s.move && (distance > MIN_DISTANCE || (distance > MIN_FLICK_DISTANCE && distance / dt > MIN_VELOCITY));
      const move = s.move;
      const dir = s.dir === 0 ? 1 : s.dir;
      if (!commit || !move) {
        reset(true);
        return;
      }
      haptic();
      const el = s.el;
      s.el = null;
      if (el) {
        el.style.transform = '';
        el.style.opacity = '';
      }
      if (move.kind === 'tab') {
        activateTab(move.tab);
        // O painel novo entra pelo lado de onde o dedo veio.
        requestAnimationFrame(() => {
          const list = move.tab.closest('[role="tablist"]');
          slideIn((list && activePanel(list)) ?? page(), dir);
        });
      } else {
        pendingScreen.current = dir;
        router.push(move.href);
      }
    };

    window.addEventListener('touchstart', onStart, { passive: true });
    window.addEventListener('touchmove', onMove, { passive: false });
    window.addEventListener('touchend', onEnd);
    const onCancel = () => {
      s.tracking = false;
      reset(true);
    };
    window.addEventListener('touchcancel', onCancel);
    return () => {
      window.removeEventListener('touchstart', onStart);
      window.removeEventListener('touchmove', onMove);
      window.removeEventListener('touchend', onEnd);
      window.removeEventListener('touchcancel', onCancel);
    };
  }, [router]);

  return null;
}
