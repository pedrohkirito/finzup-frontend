'use client';

import { Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAssistant } from '@/providers/assistant-provider';
import { cn } from '@/lib/utils';

export function AssistantTrigger({ className }: { className?: string }) {
  const { openAssistant, loading, unread } = useAssistant();
  const showUnread = unread && !loading;
  const label = loading
    ? 'Assistente pensando'
    : showUnread
      ? 'Assistente tem uma nova resposta'
      : 'Abrir assistente';

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      onClick={() => openAssistant()}
      aria-label={label}
      aria-busy={loading}
      title={label}
      className={cn('relative h-8 w-8 shrink-0', className)}
    >
      {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4" />}
      {showUnread && (
        <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-emerald-500" />
      )}
    </Button>
  );
}
