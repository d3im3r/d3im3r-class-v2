import type { Metadata } from 'next';
import Script from 'next/script';
import { Suspense } from 'react';
import 'katex/dist/katex.min.css';
import './globals.css';
import { ThemeProvider } from '@/features/theme/theme-provider';
import { themeScript } from '@/features/theme/theme-script';
import { Toaster } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import { NetworkStatus } from '@/shared/components/network-status';
import { ScrollRestorer } from '@/shared/components/scroll-restorer';
import { PWARegister } from '@/shared/components/pwa-register';
import { PWAInstallPrompt } from '@/shared/components/pwa-install-prompt';

export const metadata: Metadata = {
  title: 'Aula · Un espacio para aprender',
  description: 'Tus asignaturas, clases y laboratorios, en un solo lugar.',
  applicationName: 'Aula',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Aula',
  },
  icons: {
    icon: [
      {
        url: '/favicon-light.svg',
        type: 'image/svg+xml',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/favicon-dark.svg',
        type: 'image/svg+xml',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: [
      {
        url: '/apple-icon.png',
        sizes: '180x180',
        type: 'image/png',
      },
    ],
  },
  manifest: '/manifest.webmanifest',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body>
        <Script id="aula-theme-boot" strategy="beforeInteractive">
          {themeScript}
        </Script>
        <ThemeProvider>
          <Suspense fallback={null}>
            <ScrollRestorer />
          </Suspense>
          <TooltipProvider delayDuration={250}>{children}</TooltipProvider>
          <NetworkStatus />
          <PWARegister />
          <PWAInstallPrompt />
          <Toaster />
        </ThemeProvider>
      </body>
    </html>
  );
}
