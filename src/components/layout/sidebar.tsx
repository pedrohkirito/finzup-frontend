'use client';

import { useSyncExternalStore } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut, Moon, PanelLeft, PanelLeftClose, Sun } from 'lucide-react';
import { Logo } from '@/components/brand/logo';
import { cn, isNavLinkActive } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { SupportLink } from '@/components/layout/support-link';
import { visibleNavGroups } from '@/components/layout/nav-links';
import { useAuth, useLogout } from '@/hooks/use-auth';
import { useNavLabel, useMethodVisible } from '@/hooks/use-finance-scope';
import { useTheme } from '@/providers/theme-provider';

const STORAGE_KEY = 'finzup-sidebar-collapsed';
const CHANGE_EVENT = 'finzup-sidebar-collapsed-change';

function getCollapsed() {
  return document.documentElement.classList.contains('sidebar-collapsed');
}

function subscribeCollapsed(callback: () => void) {
  const onStorage = (event: StorageEvent) => {
    if (event.key !== STORAGE_KEY && event.key !== null) return;
    document.documentElement.classList.toggle(
      'sidebar-collapsed',
      localStorage.getItem(STORAGE_KEY) === '1',
    );
    callback();
  };
  window.addEventListener('storage', onStorage);
  window.addEventListener(CHANGE_EVENT, callback);
  return () => {
    window.removeEventListener('storage', onStorage);
    window.removeEventListener(CHANGE_EVENT, callback);
  };
}

function setCollapsed(next: boolean) {
  document.documentElement.classList.toggle('sidebar-collapsed', next);
  localStorage.setItem(STORAGE_KEY, next ? '1' : '0');
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

export function Sidebar() {
  const pathname = usePathname();
  const { data: user } = useAuth({ refetchOnWindowFocus: false });
  const navLabel = useNavLabel();
  const methodVisible = useMethodVisible();
  const logout = useLogout();
  const { theme, toggle } = useTheme();
  const collapsed = useSyncExternalStore(subscribeCollapsed, getCollapsed, () => false);
  const groups = visibleNavGroups({
    openFinance: user?.openFinance,
    isAdmin: user?.isAdmin,
    method: methodVisible,
  });
  const themeLabel = theme === 'dark' ? 'Modo claro' : 'Modo escuro';

  return (
    <aside
      data-desktop-sidebar
      className="hidden w-60 shrink-0 flex-col overflow-x-hidden border-r border-slate-200/80 bg-white transition-[width] duration-200 ease-out sidebar-collapsed:w-[72px] dark:border-white/[0.08] dark:bg-white/[0.03] md:sticky md:top-0 md:flex md:h-screen md:overflow-y-auto md:scrollbar-thin"
    >
      <div className="flex min-h-full flex-col px-3 py-4 sidebar-collapsed:px-2">
        <div className="mb-6 flex h-8 shrink-0 items-center gap-2 px-2 sidebar-collapsed:mb-4 sidebar-collapsed:h-auto sidebar-collapsed:flex-col sidebar-collapsed:px-0">
          <Logo size={28} className="h-7 w-7 dark:hidden sidebar-collapsed:dark:!block" />
          <span className="text-base font-semibold text-slate-900 sidebar-collapsed:hidden dark:hidden">
            Finzup
          </span>
          <Logo
            variant="isologo"
            size={28}
            className="hidden h-7 w-auto sidebar-collapsed:!hidden dark:block"
          />
          <button
            type="button"
            onClick={() => setCollapsed(!collapsed)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Expandir menu' : 'Recolher menu'}
            title={collapsed ? 'Expandir menu' : 'Recolher menu'}
            className="ml-auto flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-800 sidebar-collapsed:ml-0 dark:text-slate-400 dark:hover:bg-white/[0.06] dark:hover:text-slate-200"
          >
            {collapsed ? <PanelLeft className="h-4 w-4" /> : <PanelLeftClose className="h-4 w-4" />}
          </button>
        </div>

        <nav className="flex flex-col">
          {groups.map((group) => (
            <div key={group.label} className="mb-3 sidebar-collapsed:mb-2">
              <p className="px-3 pb-1 text-[11px] font-medium text-slate-400 sidebar-collapsed:hidden dark:text-slate-500">
                {group.label}
              </p>
              <div className="flex flex-col gap-0.5">
                {group.links.map(({ href, label, icon: Icon }) => {
                  const text = navLabel(href, label);
                  return (
                    <Link
                      key={href}
                      href={href}
                      title={text}
                      aria-label={text}
                      className={cn(
                        'relative flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm transition-colors sidebar-collapsed:justify-center sidebar-collapsed:px-0 sidebar-collapsed:py-2.5',
                        isNavLinkActive(pathname, href)
                          ? 'bg-brand-50 font-medium text-brand-800 before:absolute before:top-1.5 before:bottom-1.5 before:left-0 before:w-[3px] before:rounded-full before:bg-brand-500 dark:bg-white/[0.08] dark:text-brand-300 dark:before:bg-brand-400'
                          : 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-white/[0.04]',
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0 sidebar-collapsed:h-6 sidebar-collapsed:w-6" />
                      <span className="truncate sidebar-collapsed:hidden">{text}</span>
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="mt-auto flex shrink-0 flex-col gap-1 border-t border-slate-200 pt-3 dark:border-white/[0.06]">
          <SupportLink />
          <Button
            variant="ghost"
            className="justify-start sidebar-collapsed:justify-center sidebar-collapsed:px-0"
            onClick={toggle}
            title={themeLabel}
            aria-label={themeLabel}
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 sidebar-collapsed:h-6 sidebar-collapsed:w-6" />
            ) : (
              <Moon className="h-4 w-4 sidebar-collapsed:h-6 sidebar-collapsed:w-6" />
            )}
            <span className="sidebar-collapsed:hidden">{themeLabel}</span>
          </Button>
          <Button
            variant="ghost"
            className="justify-start text-red-600 sidebar-collapsed:justify-center sidebar-collapsed:px-0"
            onClick={logout}
            title="Sair"
            aria-label="Sair"
          >
            <LogOut className="h-4 w-4 sidebar-collapsed:h-6 sidebar-collapsed:w-6" />
            <span className="sidebar-collapsed:hidden">Sair</span>
          </Button>
        </div>
      </div>
    </aside>
  );
}
