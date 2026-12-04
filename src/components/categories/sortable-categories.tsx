'use client';

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
  type DropAnimation,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

const EASING = 'cubic-bezier(0.25, 1, 0.5, 1)';
const DURATION = 250;

const nameOf = (names: Map<string, string>, id: unknown) => names.get(String(id)) ?? 'categoria';

const IGNORE_DRAG = 'button, input, textarea, select, option, [role="menuitem"], [data-no-dnd]';

function isDragIgnored(target: EventTarget | null) {
  return target instanceof Element && Boolean(target.closest(IGNORE_DRAG));
}

/** Mouse: arrasta depois de 8px, pra um clique no card ainda abrir a categoria. */
class CategoryMouseSensor extends MouseSensor {
  static activators = [
    {
      eventName: 'onMouseDown' as const,
      handler: ({ nativeEvent }: { nativeEvent: MouseEvent }) => {
        if (nativeEvent.button !== 0) return false;
        return !isDragIgnored(nativeEvent.target);
      },
    },
  ];
}

/** Toque: espera ~220ms com tolerância de 5px, pra não roubar o scroll nem o toque curto. */
class CategoryTouchSensor extends TouchSensor {
  static activators = [
    {
      eventName: 'onTouchStart' as const,
      handler: ({ nativeEvent }: { nativeEvent: TouchEvent }) => {
        if (nativeEvent.touches.length > 1) return false;
        return !isDragIgnored(nativeEvent.target);
      },
    },
  ];
}

function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReduced(mq.matches);
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  return reduced;
}

const SortableMotionContext = createContext({ duration: DURATION, easing: EASING });

/** Transição dos itens que cedem lugar: 250ms com easing suave, ou instantânea se o usuário pediu menos movimento. */
export function useCategorySortableTransition() {
  const motion = useContext(SortableMotionContext);
  return { duration: motion.duration, easing: motion.easing };
}

type DestRect = { left: number; top: number; width: number; height: number };

function measureCategoryRect(id: string): DestRect | null {
  const dest = document.querySelector(`[data-category-id="${id}"]`);
  if (!dest) return null;
  const r = dest.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

function nextFrame() {
  return new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
}

/**
 * O dropAnimation padrão (e a medição no onDragEnd) vê o item ainda no lugar antigo:
 * o DndContext dispara a animação antes de o reorder aparecer no DOM, e o setQueryData
 * do onMutate não entra no mesmo flushSync. Esperamos dois frames, medimos o slot
 * final e só então animamos o overlay até lá — sem voltar à esquerda.
 */
function dropAnimationToFinalSlot(duration: number, easing: string): DropAnimation {
  return async ({ active, dragOverlay, transform }) => {
    if (!duration || !dragOverlay.node) return;
    await nextFrame();
    await nextFrame();
    const destRect = measureCategoryRect(String(active.id));
    if (!destRect) return;
    const overlayRect = dragOverlay.node.getBoundingClientRect();
    const delta = {
      x: overlayRect.left - destRect.left,
      y: overlayRect.top - destRect.top,
    };
    const initial = { x: transform.x, y: transform.y, scaleX: transform.scaleX, scaleY: transform.scaleY };
    const final = { x: transform.x - delta.x, y: transform.y - delta.y, scaleX: 1, scaleY: 1 };
    const from = { transform: CSS.Transform.toString(initial) };
    const to = { transform: CSS.Transform.toString(final) };
    if (from.transform === to.transform) return;
    const previousOpacity = active.node.style.opacity;
    active.node.style.opacity = '0.4';
    const animation = dragOverlay.node.animate([from, to], { duration, easing, fill: 'forwards' });
    await new Promise<void>((resolve) => {
      animation.onfinish = () => {
        active.node.style.opacity = previousOpacity;
        resolve();
      };
    });
  };
}

/** Área de arrastar e soltar das categorias: o card inteiro (mouse, toque longo e teclado). */
export function SortableCategories({
  ids,
  names,
  grid = false,
  onReorder,
  renderOverlay,
  children,
}: {
  ids: string[];
  /** id → nome, só para os avisos de leitor de tela. */
  names: Map<string, string>;
  grid?: boolean;
  onReorder: (ids: string[]) => void;
  /** Cópia visual do item ativo, renderizada no DragOverlay (sem listeners). */
  renderOverlay?: (id: string) => ReactNode;
  children: ReactNode;
}) {
  const reducedMotion = usePrefersReducedMotion();
  const motion = { duration: reducedMotion ? 0 : DURATION, easing: EASING };
  const idsKey = ids.join(',');
  const [ordered, setOrdered] = useState({ key: idsKey, ids });
  if (ordered.key !== idsKey) {
    setOrdered({ key: idsKey, ids });
  }
  const orderedIds = ordered.key === idsKey ? ordered.ids : ids;
  const setOrderedIds = (next: string[]) => setOrdered({ key: next.join(','), ids: next });
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(CategoryMouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(CategoryTouchSensor, { activationConstraint: { delay: 220, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragStart = ({ active }: DragStartEvent) => {
    setActiveId(String(active.id));
  };

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (over && active.id !== over.id) {
      const from = orderedIds.indexOf(String(active.id));
      const to = orderedIds.indexOf(String(over.id));
      if (from !== -1 && to !== -1) {
        const next = arrayMove(orderedIds, from, to);
        // Aplica a ordem local na hora; o dropAnimation espera o placeholder no slot final.
        flushSync(() => {
          setOrderedIds(next);
          onReorder(next);
        });
      }
    }
    setActiveId(null);
  };

  return (
    <SortableMotionContext.Provider value={motion}>
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragCancel={() => setActiveId(null)}
        onDragEnd={handleDragEnd}
        accessibility={{
          screenReaderInstructions: {
            draggable:
              'Para reordenar, aperte espaço, use as setas para mover e aperte espaço de novo para soltar. Esc cancela.',
          },
          announcements: {
            onDragStart: ({ active }) => `Pegou ${nameOf(names, active.id)}.`,
            onDragOver: ({ active, over }) =>
              over ? `${nameOf(names, active.id)} está sobre ${nameOf(names, over.id)}.` : undefined,
            onDragEnd: ({ active, over }) =>
              over
                ? `${nameOf(names, active.id)} foi solta na posição de ${nameOf(names, over.id)}.`
                : `${nameOf(names, active.id)} foi solta.`,
            onDragCancel: ({ active }) => `Reordenação de ${nameOf(names, active.id)} cancelada.`,
          },
        }}
      >
        <SortableContext items={orderedIds} strategy={grid ? rectSortingStrategy : verticalListSortingStrategy}>
          {children}
        </SortableContext>
        <DragOverlay dropAnimation={dropAnimationToFinalSlot(reducedMotion ? 0 : DURATION, EASING)}>
          {activeId && renderOverlay ? (
            <div
              className={
                reducedMotion
                  ? 'pointer-events-none cursor-grabbing'
                  : 'pointer-events-none cursor-grabbing scale-[1.02] shadow-[0_16px_40px_rgba(15,23,42,0.18)] dark:shadow-[0_16px_40px_rgba(0,0,0,0.45)]'
              }
            >
              {renderOverlay(activeId)}
            </div>
          ) : null}
        </DragOverlay>
      </DndContext>
    </SortableMotionContext.Provider>
  );
}
