import type { User } from '@/types';
import { takePendingLaunch } from './pending-launch';

/** Para onde ir depois de entrar. Se um atalho do app instalado (?novo=...) pediu login, volta para ele. */
export function getPostAuthRedirect(user: User): string {
  if (!user.billing?.hasAccess) return '/assinatura';
  return takePendingLaunch() ?? '/dashboard';
}
