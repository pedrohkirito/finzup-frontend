'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, Moon, Sun } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { cn, isNavLinkActive } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { SupportLink } from '@/components/layout/support-link';
import { visibleNavGroups } from '@/components/layout/nav-links';
import { useAuth, useLogout } from '@/hooks/use-auth';
import { useNavLabel } from '@/hooks/use-finance-scope';
import { useTheme } from '@/providers/theme-provider';

export function Sidebar() {
  const pathname = usePathname();
  const { data: user } = useAuth({ refetchOnWindowFocus: false });
  const navLabel = useNavLabel();
  const logout = useLogout();
  const { theme, toggle } = useTheme();
  const groups = visibleNavGroups({
    openFinance: user?.openFinance,
    isAdmin: user?.isAdmin,
  });

  return (
    <aside className="hidden w-60 shrink-0 flex-col border-r border-slate-200/80 bg-white dark:border-white/[0.08] dark:bg-white/[0.03] md:flex md:h-screen md:overflow-hidden">
      <div className="flex h-full flex-col px-3 py-4">
        <div className="mb-6 flex h-8 shrink-0 items-center gap-2 px-2">
          <Logo size={28} className="h-7 w-7 dark:hidden" />
          <span className="text-base font-semibold text-slate-900 dark:hidden">Finzup</span>
          <Logo variant="isologo" size={28} className="hidden h-7 w-auto dark:block" />
        </div>

        <ScrollArea className="flex-1">
          <nav className="flex flex-col pr-2">
            {groups.map((group) => (
              <div key={group.label} className="mb-3">
                <p className="px-3 pb-1 text-[11px] font-medium text-slate-400 dark:text-slate-500">
                  {group.label}
                </p>
                <div className="flex flex-col gap-0.5">
                  {group.links.map(({ href, label, icon: Icon }) => (
                    <Link
                      key={href}
                      href={href}
                      className={cn(
                        'relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors',
                        isNavLinkActive(pathname, href)
                          ? 'bg-brand-50 font-medium text-brand-800 before:absolute before:top-1.5 before:bottom-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-brand-500 dark:bg-white/[0.08] dark:text-brand-300 dark:before:bg-brand-400'
                          : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-white/[0.04]',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      <span className="truncate">{navLabel(href, label)}</span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </nav>
        </ScrollArea>

        <div className="mt-auto flex shrink-0 flex-col gap-1 border-t border-slate-200 pt-3 dark:border-white/[0.06]">
          <SupportLink />
          <Button variant="ghost" className="justify-start" onClick={toggle}>
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
          </Button>
          <Button variant="ghost" className="justify-start text-red-600" onClick={logout}>
            <LogOut className="h-4 w-4" />
            Sair
          </Button>
        </div>
      </div>
    </aside>
  );
}
