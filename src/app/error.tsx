'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { AlertTriangle, Home, RefreshCw, WifiOff } from 'lucide-react';
import { Button } from '@/components/ui/button';

export default function ErrorBoundary({
  error,
  retry,
  reset,
}: {
  error: unknown;
  retry?: () => void;
  reset?: () => void;
}) {
  const errObj = error instanceof Error ? error : null;
  const message = errObj?.message ?? '';
  const digest =
    errObj && 'digest' in errObj && typeof (errObj as { digest?: unknown }).digest === 'string'
      ? (errObj as { digest: string }).digest
      : undefined;

  useEffect(() => {
    console.error('[Aula ErrorBoundary]', error);
  }, [error]);

  const lower = message.toLowerCase();
  const isNetworkError =
    lower.includes('fetch') ||
    lower.includes('network') ||
    lower.includes('database') ||
    lower.includes('connection') ||
    lower.includes('timeout') ||
    lower.includes('session') ||
    (typeof navigator !== 'undefined' && !navigator.onLine);

  const handleRetry = () => {
    if (typeof retry === 'function') {
      retry();
    } else if (typeof reset === 'function') {
      reset();
    } else if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-background p-6 text-center text-foreground">
      <div className="w-full max-w-md space-y-7">
        <div className="flex flex-col items-center gap-4">
          <div className="relative">
            <div className="absolute inset-0 rounded-full bg-primary/20 blur-3xl" />
            <div className="relative rounded-3xl border border-border bg-card p-6 shadow-sm">
              {isNetworkError ? (
                <WifiOff className="h-11 w-11 text-primary" />
              ) : (
                <AlertTriangle className="h-11 w-11 text-destructive" />
              )}
            </div>
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-bold tracking-tight">
              {isNetworkError ? 'Error de conexión' : 'Algo salió mal'}
            </h1>
            <p className="mx-auto max-w-xs text-sm text-muted-foreground">
              {isNetworkError
                ? 'No pudimos conectar con el servidor. Verifica tu conexión a internet e intenta de nuevo.'
                : 'Se produjo un error inesperado al cargar esta vista. Puedes reintentar o regresar al inicio.'}
            </p>
          </div>
        </div>

        <div className="flex flex-col gap-3">
          <Button onClick={handleRetry} className="h-11 w-full rounded-xl font-semibold">
            <RefreshCw className="h-4 w-4" />
            Reintentar ahora
          </Button>

          <Button asChild variant="outline" className="h-11 w-full rounded-xl font-medium">
            <Link href="/">
              <Home className="h-4 w-4" />
              Volver al inicio
            </Link>
          </Button>
        </div>

        {process.env.NODE_ENV === 'development' && (message || digest) && (
          <div className="mt-6 max-h-48 overflow-auto rounded-xl border border-border bg-muted/50 p-4 text-left">
            {message && (
              <p className="break-all font-mono text-xs text-muted-foreground">{message}</p>
            )}
            {digest && <p className="mt-2 font-mono text-xs text-primary">Digest: {digest}</p>}
          </div>
        )}
      </div>
    </div>
  );
}
