'use client';

import { Eye, EyeOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useValuesHidden } from '@/hooks/use-values-hidden';

export function HideValuesButton() {
  const { hidden, toggle } = useValuesHidden();
  const label = hidden ? 'Mostrar valores' : 'Ocultar valores';
  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      className="h-11 w-11 shrink-0 md:h-8 md:w-8"
      onClick={toggle}
      aria-pressed={hidden}
      aria-label={label}
      title={label}
    >
      {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </Button>
  );
}
