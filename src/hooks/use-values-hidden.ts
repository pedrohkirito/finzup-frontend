'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { areValuesHidden, setValuesHidden, subscribeValuesHidden } from '@/lib/privacy';

export function useValuesHidden() {
  const hidden = useSyncExternalStore(subscribeValuesHidden, areValuesHidden, () => false);
  const toggle = useCallback(() => setValuesHidden(!areValuesHidden()), []);
  return { hidden, toggle };
}
