'use client';

import { useEffect, useState } from 'react';
import { RefreshCw, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';

export function NetworkStatus() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    setIsOffline(!navigator.onLine);

    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  if (!isOffline) return null;

  return (
    <aside
      role="status"
      aria-live="assertive"
      className="fixed bottom-5 left-1/2 z-[9999] w-[92%] max-w-md -translate-x-1/2"
    >
      <div className="flex flex-col gap-3 rounded-2xl border border-border bg-destructive p-4 text-destructive-foreground shadow-2xl backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-white/15 p-2">
            <WifiOff className="h-5 w-5" />
          </div>
          <div className="flex flex-col">
            <span className="text-sm font-bold tracking-tight">Sin conexión a internet</span>
            <span className="text-xs opacity-90">
              Algunas funciones podrían no estar disponibles hasta reconectar.
            </span>
          </div>
        </div>

        <Button
          variant="outline"
          size="sm"
          onClick={() => window.location.reload()}
          className="h-9 w-full rounded-xl border-white/25 bg-white text-xs font-semibold text-destructive hover:bg-white/90"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Reintentar conexión
        </Button>
      </div>
    </aside>
  );
}
