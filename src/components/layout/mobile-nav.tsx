'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Headset, LayoutDashboard, ListChecks, Loader2, LogOut, Moon, MoreHorizontal, Plus, Sparkles, Sun } from 'lucide-react';
import { cn, isNavLinkActive } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { SupportDialog } from '@/components/layout/support-link';
import { LANCAMENTOS_HREF, LANCAMENTOS_HREFS, MOBILE_BAR_HREFS, visibleNavGroups } from '@/components/layout/nav-links';
import { useQuickAdd } from '@/components/despesas/quick-expense-dialog';
import { useAssistant } from '@/providers/assistant-provider';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth, useLogout } from '@/hooks/use-auth';
import { useNavLabel } from '@/hooks/use-finance-scope';
import { useTheme } from '@/providers/theme-provider';

type NavItemProps = {
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  active: boolean;
  href?: string;
  onClick?: () => void;
  spin?: boolean;
  badge?: boolean;
};

function NavItem({ label, icon: Icon, active, href, onClick, spin, badge }: NavItemProps) {
  const className = cn(
    'flex h-full min-w-0 flex-col items-center justify-center gap-0.5 rounded-xl px-0 text-[10.5px] font-medium transition-colors',
    active ? 'text-brand-800 dark:text-brand-300' : 'text-slate-500 hover:text-slate-700 dark:hover:text-slate-300',
  );
  const content = (
    <>
      <span
        className={cn(
          'relative flex h-8 w-8 items-center justify-center rounded-xl',
          active && 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-300',
        )}
      >
        <Icon className={cn('h-5 w-5', spin && 'animate-spin')} />
        {badge && <span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-emerald-500" />}
      </span>
      <span className="max-w-full truncate">{label}</span>
    </>
  );
  if (href) {
    return (
      <Link href={href} className={className} aria-current={active ? 'page' : undefined}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={cn(className, 'cursor-pointer')} aria-pressed={active}>
      {content}
    </button>
  );
}

export function MobileNav() {
  const pathname = usePathname();
  const logout = useLogout();
  const { theme, toggle } = useTheme();
  const [moreOpen, setMoreOpen] = useState(false);
  const { data: user } = useAuth({ refetchOnWindowFocus: false });
  const navLabel = useNavLabel();
  const [supportOpen, setSupportOpen] = useState(false);
  const { openQuickExpense } = useQuickAdd();
  const { openAssistant, open: assistantOpen, loading: assistantLoading, unread: assistantUnread } = useAssistant();
  const moreGroups = visibleNavGroups({
    openFinance: user?.openFinance,
    isAdmin: user?.isAdmin,
  })
    .map((group) => ({
      ...group,
      links: group.links
        .filter((link) => !MOBILE_BAR_HREFS.has(link.href))
        .map((link) => ({ ...link, label: navLabel(link.href, link.label) })),
    }))
    .filter((group) => group.links.length > 0);

  const isMoreActive = moreGroups.some((group) =>
    group.links.some(({ href }) => isNavLinkActive(pathname, href)),
  );

  return (
    <>
      <nav className="safe-bottom fixed bottom-0 left-0 right-0 z-40 border-t border-slate-200/80 bg-white/95 px-2 backdrop-blur-xl md:hidden dark:border-white/[0.1] dark:bg-[#020618]/90">
        <div className="mx-auto grid h-[var(--mobile-nav-height)] max-w-lg grid-cols-5 items-center">
          <NavItem
            href="/dashboard"
            label="Resumo"
            icon={LayoutDashboard}
            active={isNavLinkActive(pathname, '/dashboard')}
          />
          <NavItem
            href={LANCAMENTOS_HREF}
            label="Lançamentos"
            icon={ListChecks}
            active={LANCAMENTOS_HREFS.some((href) => isNavLinkActive(pathname, href))}
          />

          <div className="flex justify-center">
            <button
              type="button"
              onClick={openQuickExpense}
              aria-label="Nova despesa"
              className="flex h-14 w-14 -translate-y-3 cursor-pointer items-center justify-center rounded-full bg-brand-600 text-white shadow-[0_6px_18px_rgba(3,182,230,0.4)] ring-4 ring-white transition-transform active:scale-95 dark:bg-brand-500 dark:ring-[#020618]"
            >
              <Plus className="h-7 w-7" strokeWidth={2.5} />
            </button>
          </div>

          <NavItem
            label="Assistente"
            icon={assistantLoading ? Loader2 : Sparkles}
            spin={assistantLoading}
            badge={assistantUnread && !assistantLoading}
            active={assistantOpen || pathname === '/dashboard/assistente'}
            onClick={pathname === '/dashboard/assistente' ? undefined : () => openAssistant()}
          />
          <NavItem
            label="Mais"
            icon={MoreHorizontal}
            active={isMoreActive || moreOpen}
            onClick={() => setMoreOpen(true)}
          />
        </div>
      </nav>

      <Dialog open={moreOpen} onOpenChange={setMoreOpen}>
        <DialogContent className="fixed bottom-0 left-0 right-0 top-auto max-h-[85dvh] w-full max-w-none translate-x-0 translate-y-0 rounded-b-none rounded-t-3xl sm:bottom-auto sm:left-[50%] sm:right-auto sm:top-[50%] sm:w-[calc(100%-2rem)] sm:max-w-lg sm:translate-x-[-50%] sm:translate-y-[-50%] sm:rounded-2xl">
          <div className="mx-auto -mt-1 h-1 w-10 shrink-0 rounded-full bg-slate-300 sm:hidden dark:bg-white/20" />
          <DialogHeader>
            <DialogTitle>Mais opções</DialogTitle>
          </DialogHeader>
          <div className="max-h-[60dvh] space-y-4 overflow-y-auto">
            {moreGroups.map((group) => (
              <div key={group.label}>
                <p className="px-3 pb-1 text-[11px] font-medium text-slate-400">{group.label}</p>
                <div className="space-y-0.5">
                  {group.links.map(({ href, icon: Icon, label }) => {
                    const active = isNavLinkActive(pathname, href);
                    return (
                      <Link
                        key={href}
                        href={href}
                        onClick={() => setMoreOpen(false)}
                        className={cn(
                          'flex min-h-11 items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                          active
                            ? 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-300'
                            : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-white/[0.06]',
                        )}
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span className="truncate">{label}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
          <div className="space-y-1 border-t border-slate-200 pt-3 dark:border-white/[0.08]">
            <Button
              variant="ghost"
              className="h-11 w-full justify-start gap-3 px-3"
              onClick={() => {
                setMoreOpen(false);
                setSupportOpen(true);
              }}
            >
              <Headset className="h-5 w-5" />
              Suporte
            </Button>
            <Button variant="ghost" className="h-11 w-full justify-start gap-3 px-3" onClick={toggle}>
              {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
              {theme === 'dark' ? 'Modo claro' : 'Modo escuro'}
            </Button>
            <Button
              variant="ghost"
              className="h-11 w-full justify-start gap-3 px-3 text-red-600 hover:text-red-700"
              onClick={logout}
            >
              <LogOut className="h-5 w-5" />
              Sair
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <SupportDialog open={supportOpen} onOpenChange={setSupportOpen} />
    </>
  );
}
