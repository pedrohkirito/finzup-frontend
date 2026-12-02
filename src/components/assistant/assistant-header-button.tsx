'use client';

import { usePathname } from 'next/navigation';
import { AssistantTrigger } from '@/components/assistant/assistant-trigger';

export function AssistantHeaderButton() {
  const pathname = usePathname();
  if (pathname === '/dashboard/assistente') return null;
  // No celular o Assistente fica na barra inferior.
  return (
    <div className="hidden md:block">
      <AssistantTrigger />
    </div>
  );
}
