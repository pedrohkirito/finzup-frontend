'use client';

import { useState, type ReactNode } from 'react';
import {
  DndContext,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  arrayMove,
  rectSortingStrategy,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from '@dnd-kit/sortable';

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

/** Área de arrastar e soltar das categorias: o card inteiro (mouse, toque longo e teclado). */
export function SortableCategories({
  ids,
  names,
  grid = false,
  onReorder,
  children,
}: {
  ids: string[];
  /** id → nome, só para os avisos de leitor de tela. */
  names: Map<string, string>;
  grid?: boolean;
  onReorder: (ids: string[]) => void;
  children: ReactNode;
}) {
  const idsKey = ids.join(',');
  const [ordered, setOrdered] = useState({ key: idsKey, ids });
  if (ordered.key !== idsKey) {
    setOrdered({ key: idsKey, ids });
  }
  const orderedIds = ordered.key === idsKey ? ordered.ids : ids;
  const setOrderedIds = (next: string[]) => setOrdered({ key: next.join(','), ids: next });

  const sensors = useSensors(
    useSensor(CategoryMouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(CategoryTouchSensor, { activationConstraint: { delay: 220, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = orderedIds.indexOf(String(active.id));
    const to = orderedIds.indexOf(String(over.id));
    if (from === -1 || to === -1) return;
    const next = arrayMove(orderedIds, from, to);
    setOrderedIds(next);
    onReorder(next);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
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
    </DndContext>
  );
}
