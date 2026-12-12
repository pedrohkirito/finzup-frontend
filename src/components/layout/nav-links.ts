import type { LucideIcon } from 'lucide-react';
import {
  BarChart3,
  Briefcase,
  Calculator,
  Building2,
  CalendarDays,
  CalendarClock,
  CalendarRange,
  Crown,
  FileUp,
  Footprints,
  Gauge,
  HandCoins,
  Heart,
  Landmark,
  LayoutDashboard,
  PiggyBank,
  Receipt,
  Scale,
  Settings,
  Sparkles,
  Tags,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { BABY_STEPS_ENABLED } from '@/lib/feature-flags';

export type NavLinkItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export type NavGroup = {
  label: string;
  links: NavLinkItem[];
};

export const LANCAMENTOS_HREF = '/dashboard/lancamentos';

/** Destinos que a barra inferior do celular já cobre (ficam fora da folha "Mais"). */
export const MOBILE_BAR_HREFS = new Set([
  '/dashboard',
  '/dashboard/receitas',
  '/dashboard/despesas',
  '/dashboard/assistente',
]);

/** Rotas em que o item "Lançamentos" da barra inferior fica ativo. */
export const LANCAMENTOS_HREFS = [LANCAMENTOS_HREF, '/dashboard/receitas', '/dashboard/despesas'];

const ADMIN_LINK: NavLinkItem = {
  href: '/dashboard/interno',
  label: 'Painel interno',
  icon: Gauge,
};

export const NAV_GROUPS: NavGroup[] = [
  {
    label: 'Visão',
    links: [
      { href: '/dashboard', label: 'Resumo', icon: LayoutDashboard },
      { href: '/dashboard/meses', label: 'Meses', icon: CalendarClock },
      { href: '/dashboard/relatorios', label: 'Relatórios', icon: BarChart3 },
      { href: '/dashboard/fluxo', label: 'Fluxo de caixa', icon: CalendarDays },
      { href: '/dashboard/patrimonio', label: 'Patrimônio', icon: Scale },
    ],
  },
  {
    label: 'Lançamentos',
    links: [
      { href: '/dashboard/receitas', label: 'Receitas', icon: TrendingUp },
      { href: '/dashboard/despesas', label: 'Despesas', icon: Receipt },
      { href: '/dashboard/doacoes', label: 'Doações', icon: Heart },
      { href: '/dashboard/a-receber', label: 'A receber', icon: Users },
    ],
  },
  {
    label: 'Planejar',
    links: [
      { href: '/dashboard/categorias', label: 'Categorias', icon: Tags },
      { href: '/dashboard/planejamento', label: 'Planejamento', icon: CalendarRange },
      { href: '/dashboard/investimentos', label: 'Investimentos', icon: PiggyBank },
      { href: '/dashboard/caixinhas', label: 'Caixinhas', icon: Wallet },
      { href: '/dashboard/simulacoes-clt', label: 'Simulações CLT', icon: Calculator },
      { href: '/dashboard/open-finance', label: 'Open Finance', icon: Landmark },
      ...(BABY_STEPS_ENABLED
        ? [{ href: '/dashboard/metodo', label: 'Método', icon: Footprints }]
        : []),
    ],
  },
  {
    label: 'Empresa',
    links: [
      { href: '/dashboard/painel', label: 'Painel do dono', icon: Briefcase },
      { href: '/dashboard/pro-labore', label: 'Pró-labore', icon: HandCoins },
      { href: '/dashboard/empresas', label: 'Empresas', icon: Building2 },
      { href: '/dashboard/importar', label: 'Extratos', icon: FileUp },
    ],
  },
  {
    label: 'Conta',
    links: [
      { href: '/dashboard/assistente', label: 'Assistente', icon: Sparkles },
      { href: '/dashboard/planos', label: 'Planos', icon: Crown },
      { href: '/dashboard/configuracoes', label: 'Configurações', icon: Settings },
    ],
  },
];

export function visibleNavGroups(options: {
  openFinance?: boolean;
  isAdmin?: boolean;
  /** Falso quando uma empresa está aberta: o Método é só da vida pessoal. */
  method?: boolean;
}): NavGroup[] {
  return NAV_GROUPS.map((group) => {
    const links = group.links.filter(
      (link) =>
        (link.href !== '/dashboard/open-finance' || options.openFinance) &&
        (link.href !== '/dashboard/metodo' || options.method !== false),
    );
    if (group.label === 'Conta' && options.isAdmin) links.push(ADMIN_LINK);
    return { ...group, links };
  }).filter((group) => group.links.length > 0);
}
