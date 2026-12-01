'use client';

import { createContext, useContext, type ReactNode } from 'react';

const EntryDragHandleContext = createContext<ReactNode>(null);

export function EntryDragHandleProvider({
  value,
  children,
}: {
  value: ReactNode;
  children: ReactNode;
}) {
  return <EntryDragHandleContext.Provider value={value}>{children}</EntryDragHandleContext.Provider>;
}

export function useEntryDragHandle() {
  return useContext(EntryDragHandleContext);
}
