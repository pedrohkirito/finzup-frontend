import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { Analytics } from '@vercel/analytics/next';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { MetaPixel } from '@/components/analytics/meta-pixel';
import { MixpanelProvider } from '@/components/analytics/mixpanel-provider';
import './globals.css';
import { QueryProvider } from '@/providers/query-provider';
import { ThemeProvider } from '@/providers/theme-provider';
import { ServiceWorkerRegister } from '@/components/pwa/service-worker-register';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://finzup.com.br'),
  title: 'Finzup — Organização Financeira',
  description: 'Gerencie receitas, despesas e investimentos de forma simples',
  applicationName: 'Finzup',
  appleWebApp: {
    capable: true,
    title: 'Finzup',
    statusBarStyle: 'black',
  },
  // iOS antigos só reconhecem a versão com prefixo "apple-".
  other: { 'apple-mobile-web-app-capable': 'yes' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#020618',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} ${geistMono.variable} h-full`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var t=localStorage.getItem('finzup-theme');var l=location.pathname==='/';document.documentElement.classList.toggle('dark',l||t!=='light')}catch(e){document.documentElement.classList.add('dark')}})();`,
          }}
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(localStorage.getItem('finzup-sidebar-collapsed')==='1')document.documentElement.classList.add('sidebar-collapsed')}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-full antialiased">
        <QueryProvider>
          <ThemeProvider>{children}</ThemeProvider>
        </QueryProvider>
        <Analytics />
        <SpeedInsights />
        <MixpanelProvider />
        <MetaPixel />
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}
