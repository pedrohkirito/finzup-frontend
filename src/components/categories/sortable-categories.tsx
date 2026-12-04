'use client';

import type { ReactNode } from 'react';
import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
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

/** Área de arrastar e soltar das categorias: mouse, toque (pela alça) e teclado. Chama onReorder com os ids na nova ordem. */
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
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    if (!over || active.id === over.id) return;
    const from = ids.indexOf(String(active.id));
    const to = ids.indexOf(String(over.id));
    if (from === -1 || to === -1) return;
    onReorder(arrayMove(ids, from, to));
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
            over ? `${nameOf(names, active.id)} foi solta na posição de ${nameOf(names, over.id)}.` : `${nameOf(names, active.id)} foi solta.`,
          onDragCancel: ({ active }) => `Reordenação de ${nameOf(names, active.id)} cancelada.`,
        },
      }}
    >
      <SortableContext items={ids} strategy={grid ? rectSortingStrategy : verticalListSortingStrategy}>
        {children}
      </SortableContext>
    </DndContext>
  );
}
