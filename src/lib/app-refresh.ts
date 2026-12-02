'use client';

import { useEffect, useRef } from 'react';

export type RefreshListener = () => Promise<unknown> | unknown;

const listeners = new Set<RefreshListener>();

export const APP_REFRESH_EVENT = 'aula:app-refresh';

/**
 * Registra un callback reactivo que se ejecutará cuando el usuario pulse
 * el botón de sincronización global o se dispare un refresco programático.
 */
export function registerRefreshListener(fn: RefreshListener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * Ejecuta todos los listeners registrados y emite un evento DOM global.
 * Los errores individuales se aíslan para no interrumpir a otros suscriptores.
 */
export async function triggerClientRefreshListeners(): Promise<void> {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(APP_REFRESH_EVENT));
  }
  const activeListeners = Array.from(listeners);
  if (activeListeners.length === 0) return;

  await Promise.allSettled(
    activeListeners.map(async (fn) => {
      try {
        await fn();
      } catch (err) {
        console.error('[Aula Refresh] Error ejecutando listener:', err);
      }
    })
  );
}

/**
 * Hook para suscribir una vista cliente al refresco global sin causar re-registros.
 */
export function useAppRefresh(callback: RefreshListener): void {
  const callbackRef = useRef(callback);
  callbackRef.current = callback;

  useEffect(() => {
    return registerRefreshListener(() => callbackRef.current());
  }, []);
}
