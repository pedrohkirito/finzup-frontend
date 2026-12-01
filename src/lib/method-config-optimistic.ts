import type { BabyStepState, MethodConfigInput } from '@/types';

/** Ajuste local até a API devolver métricas recalculadas. */
export function applyMethodConfigOptimistic(state: BabyStepState, input: MethodConfigInput): BabyStepState {
  if (input.reset) return state;
  const patchBucket = (items: BabyStepState['config']['steps'], changes?: MethodConfigInput['steps']) => {
    if (!changes?.length) return items;
    return items.map((item) => {
      const change = changes.find((c) => c.key === item.key);
      if (!change) return item;
      return {
        ...item,
        ...(change.enabled !== undefined ? { enabled: change.enabled } : {}),
        params: change.params
          ? item.params.map((p) =>
              change.params![p.key] !== undefined ? { ...p, value: change.params![p.key] as number | boolean } : p,
            )
          : item.params,
      };
    });
  };
  return {
    ...state,
    config: {
      steps: patchBucket(state.config.steps, input.steps),
      principles: patchBucket(state.config.principles, input.principles),
    },
  };
}