'use client';

import { useEffect, useState, type ReactNode } from 'react';
import {
  DndContext,
  type CollisionDetection,
  type DragEndEvent,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { SortableContext, arrayMove, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { SortableItem } from '@/components/despesas/sortable-list';
import { EntryDragHandleProvider } from '@/components/finance/entry-drag-handle';
import { EntrySearchEmpty, EntrySearchField, useEntryFilter } from '@/components/finance/entry-search';
import { cn, formatCurrency } from '@/lib/utils';
import { financeTones, type FinanceTone } from '@/lib/finance-tones';
import { groupEntriesByDay, type DayGroup } from '@/lib/group-entries-by-day';

export function CategoryChip({ name }: { name: string }) {
  return <span className="max-w-[10rem] truncate">{name}</span>;
}

export function SignedAmount({
  tone,
  value,
  suffix,
}: {
  tone: FinanceTone;
  value: number;
  suffix?: ReactNode;
}) {
  return (
    <span className={cn('tabular-nums', financeTones[tone].amount)}>
      {formatCurrency(value)}
      {suffix}
    </span>
  );
}

export function EmptyEntries({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className="rounded-[1.25rem] border border-dashed border-slate-200 px-6 py-10 text-center dark:border-white/10">
      <p className="text-sm text-slate-500 dark:text-slate-400">{message}</p>
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  );
}

const listClassName =
  'divide-y divide-slate-100 overflow-hidden rounded-[1.25rem] border border-slate-200/70 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04),0_12px_32px_rgba(15,23,42,0.05)] dark:divide-white/[0.06] dark:border-white/10 dark:bg-white/[0.05] dark:shadow-none';

function applyGroupOrder<T extends { id: string }>(items: T[], group: DayGroup<T>, reordered: T[]): T[] {
  const queue = [...reordered];
  const ids = new Set(group.items.map((item) => item.id));
  return items.map((item) => (ids.has(item.id) ? queue.shift()! : item));
}

export function DatedEntryList<T extends { id: string; day?: number | null }>({
  items,
  onReorder,
  sortable = true,
  children,
}: {
  items: T[];
  /** Lista completa, com a ordem do grupo alterado no lugar. */
  onReorder?: (items: T[]) => void | Promise<void>;
  sortable?: boolean;
  children: (item: T) => ReactNode;
}) {
  const [localItems, setLocalItems] = useState(items);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 8 } }));
  const { query, setQuery, filtered, active: searching } = useEntryFilter(localItems);
  const canSort = sortable && !!onReorder && !searching;

  useEffect(() => {
    setLocalItems(items);
  }, [items]);

  const groups = groupEntriesByDay(filtered);
  const hasDays = groups.some((group) => group.day != null);
  if (!localItems.length) return null;

  const collisionDetection: CollisionDetection = (args) => {
    const group = groupEntriesByDay(localItems).find((entry) => entry.items.some((item) => item.id === args.active.id));
    if (!group) return [];
    const ids = new Set(group.items.map((item) => item.id));
    return closestCenter({
      ...args,
      droppableContainers: args.droppableContainers.filter((container) => ids.has(String(container.id))),
    });
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id || !onReorder) return;

    const current = groupEntriesByDay(localItems);
    const group = current.find((entry) => entry.items.some((item) => item.id === active.id));
    if (!group || !group.items.some((item) => item.id === over.id) || group.items.length < 2) return;

    const oldIndex = group.items.findIndex((item) => item.id === active.id);
    const newIndex = group.items.findIndex((item) => item.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const next = applyGroupOrder(localItems, group, arrayMove(group.items, oldIndex, newIndex));
    setLocalItems(next);
    void onReorder(next);
  };

  const renderGroup = (group: DayGroup<T>) => {
    const sortableGroup = canSort && group.items.length > 1;
    const rows = group.items.map((item) =>
      sortableGroup ? (
        <SortableItem key={item.id} id={item.id}>
          {({ dragHandle }) => (
            <EntryDragHandleProvider value={dragHandle}>{children(item)}</EntryDragHandleProvider>
          )}
        </SortableItem>
      ) : (
        <div key={item.id}>{children(item)}</div>
      ),
    );

    const list = sortableGroup ? (
      <SortableContext items={group.items.map((item) => item.id)} strategy={verticalListSortingStrategy}>
        <div className={listClassName}>{rows}</div>
      </SortableContext>
    ) : (
      <div className={listClassName}>{rows}</div>
    );

    if (!hasDays) return list;

    return (
      <section key={group.day ?? 'none'}>
        <p className="mb-1.5 px-1 text-xs font-medium text-slate-500 dark:text-slate-400">{group.label}</p>
        {list}
      </section>
    );
  };

  const body =
    filtered.length === 0 ? null : hasDays ? <div className="space-y-5">{groups.map(renderGroup)}</div> : renderGroup(groups[0]);
  const list = filtered.length === 0 ? (
    <EntrySearchEmpty />
  ) : canSort ? (
    <DndContext sensors={sensors} collisionDetection={collisionDetection} onDragEnd={handleDragEnd}>
      {body}
    </DndContext>
  ) : (
    body
  );

  return (
    <div className="space-y-3">
      <EntrySearchField value={query} onChange={setQuery} />
      {list}
    </div>
  );
}
