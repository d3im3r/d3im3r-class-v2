'use client';

import { useEffect, useState } from 'react';
import { Check, Download, PlusSquare, Share2, Smartphone, X } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

const DISMISS_STORAGE_KEY = 'aula_pwa_dismissed_until';
const DISMISS_DAYS = 3;

export function PWAInstallPrompt() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [showPrompt, setShowPrompt] = useState(false);
  const [isIOS, setIsIOS] = useState(false);
  const [showIOSGuide, setShowIOSGuide] = useState(false);
  const [isInstalled, setIsInstalled] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);

    const nav = window.navigator as Navigator & { standalone?: boolean };
    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches || nav.standalone === true;

    if (isStandalone) {
      setIsInstalled(true);
      return;
    }

    try {
      const dismissedUntil = localStorage.getItem(DISMISS_STORAGE_KEY);
      if (dismissedUntil && Number(dismissedUntil) > Date.now()) {
        return;
      }
    } catch {
      // Ignore storage errors
    }

    const ua = window.navigator.userAgent.toLowerCase();
    const isIOSDevice =
      /iphone|ipad|ipod/.test(ua) && !(window as unknown as { MSStream?: unknown }).MSStream;

    if (isIOSDevice) {
      setIsIOS(true);
      const timer = setTimeout(() => setShowPrompt(true), 2500);
      return () => clearTimeout(timer);
    }

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setTimeout(() => setShowPrompt(true), 1500);
    };

    const handleAppInstalled = () => {
      setIsInstalled(true);
      setShowPrompt(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallClick = async () => {
    if (isIOS) {
      setShowIOSGuide(true);
      return;
    }
    if (!deferredPrompt) return;

    try {
      await deferredPrompt.prompt();
      const result = await deferredPrompt.userChoice;
      if (result.outcome === 'accepted') {
        setShowPrompt(false);
        setIsInstalled(true);
      }
      setDeferredPrompt(null);
    } catch (err) {
      console.error('[Aula PWA] Error en el prompt de instalación:', err);
    }
  };

  const handleDismiss = () => {
    setShowPrompt(false);
    setShowIOSGuide(false);
    try {
      const until = Date.now() + DISMISS_DAYS * 24 * 60 * 60 * 1000;
      localStorage.setItem(DISMISS_STORAGE_KEY, until.toString());
    } catch {
      // Ignore storage errors
    }
  };

  if (!mounted || isInstalled || !showPrompt) {
    return null;
  }

  return (
    <aside
      aria-label="Instalar aplicación Aula"
      className="fixed right-3 bottom-3 left-3 z-[9998] sm:right-6 sm:bottom-6 sm:left-auto sm:max-w-md"
    >
      <div className="relative overflow-hidden rounded-2xl border border-primary/30 bg-card/95 p-4 text-card-foreground shadow-2xl backdrop-blur-xl sm:p-5">
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Cerrar notificación de instalación"
          className="absolute top-3 right-3 rounded-full p-1.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="h-4 w-4" />
        </button>

        {!showIOSGuide ? (
          <div className="space-y-3.5">
            <div className="flex items-start gap-3 pr-6">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 p-1.5">
                <img
                  src="/favicon-192x192.png"
                  alt="Aula"
                  width={32}
                  height={32}
                  className="h-8 w-8 rounded-lg object-contain"
                />
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h3 className="text-sm font-bold tracking-tight text-foreground">
                    Instalar Aula
                  </h3>
                  <span className="rounded-md border border-primary/25 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-primary">
                    App Web
                  </span>
                </div>
                <p className="mt-1 text-xs leading-snug text-muted-foreground">
                  Instala Aula en tu dispositivo para acceder rápido a tus clases y leer incluso con
                  conexión inestable.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 pt-0.5">
              <Button
                onClick={handleInstallClick}
                size="sm"
                className="h-9 flex-1 rounded-xl text-xs font-semibold"
              >
                <Download className="h-3.5 w-3.5" />
                Instalar aplicación
              </Button>
              <Button
                onClick={handleDismiss}
                variant="ghost"
                size="sm"
                className="h-9 rounded-xl px-3 text-xs font-medium text-muted-foreground"
              >
                Ahora no
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                <Smartphone className="h-4 w-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-foreground">Instalar en iPhone / iPad</h3>
                <p className="text-[11px] text-muted-foreground">Sigue estos pasos en Safari:</p>
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-3 text-xs">
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-border bg-background text-[11px] font-bold text-primary">
                  1
                </span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  Pulsa <Share2 className="inline h-3 w-3 text-primary" />{' '}
                  <strong>Compartir</strong> en la barra inferior.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-border bg-background text-[11px] font-bold text-primary">
                  2
                </span>
                <span className="inline-flex flex-wrap items-center gap-1">
                  Selecciona <PlusSquare className="inline h-3 w-3 text-primary" />{' '}
                  <strong>Añadir a pantalla de inicio</strong>.
                </span>
              </div>
            </div>

            <Button onClick={handleDismiss} size="sm" className="h-9 w-full rounded-xl text-xs">
              <Check className="h-3.5 w-3.5" />
              Entendido
            </Button>
          </div>
        )}
      </div>
    </aside>
  );
}
