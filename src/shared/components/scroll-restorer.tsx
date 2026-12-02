'use client';

import { useEffect } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

/**
 * Restaura el scroll del documento si Radix UI deja estilos residuales
 * (`overflow: hidden`, `pointer-events: none`, `data-scroll-locked`) tras cerrar
 * diálogos/sheets o navegar entre rutas.
 */
export function ScrollRestorer() {
  const pathname = usePathname();
  const searchParams = useSearchParams();

  useEffect(() => {
    const restoreScroll = () => {
      const activeOverlays = document.querySelectorAll(
        '[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"], [role="menu"][data-state="open"]'
      );

      if (activeOverlays.length === 0) {
        if (
          document.body.style.overflow === 'hidden' ||
          document.body.style.pointerEvents === 'none' ||
          document.body.hasAttribute('data-scroll-locked')
        ) {
          document.body.style.overflow = '';
          document.body.style.pointerEvents = '';
          document.body.style.paddingRight = '';
          document.body.removeAttribute('data-scroll-locked');
          document.documentElement.style.overflow = '';
        }
      }
    };

    restoreScroll();
    const timeoutId = setTimeout(restoreScroll, 120);

    const observer = new MutationObserver(() => {
      setTimeout(restoreScroll, 80);
    });

    observer.observe(document.body, {
      attributes: true,
      attributeFilter: ['style', 'data-scroll-locked'],
    });

    return () => {
      clearTimeout(timeoutId);
      observer.disconnect();
    };
  }, [pathname, searchParams]);

  return null;
}
