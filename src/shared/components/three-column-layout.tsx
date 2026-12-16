'use client';

import React, { useState, useEffect, useCallback } from 'react';
import {
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';

export interface ThreeColumnLayoutProps {
  /** Encabezado del aside izquierdo */
  leftHeader?: React.ReactNode;
  /** Contenido del árbol de navegación o selector */
  leftContent: React.ReactNode;
  /** Pie del aside izquierdo */
  leftFooter?: React.ReactNode;
  /** Título accesible del aside izquierdo */
  leftTitle?: string;
  /** Icono representativo del aside izquierdo */
  leftIcon?: React.ReactNode;
  /** Ancho del panel izquierdo en tailwind (por defecto w-72 md:w-80) */
  leftWidthClass?: string;

  /** Encabezado o barra superior del lienzo central (breadcrumbs, acciones) */
  centerHeader?: React.ReactNode;
  /** Acciones adicionales en la barra superior derecha del lienzo central */
  centerActions?: React.ReactNode;
  /** Contenido principal enfocado (Lector, Editor, Timeline) */
  children: React.ReactNode;
  /** Pie o barra inferior del lienzo central */
  centerFooter?: React.ReactNode;

  /** Encabezado del aside derecho (pestañas, títulos) */
  rightHeader?: React.ReactNode;
  /** Contenido de recursos, herramientas o inspector */
  rightContent?: React.ReactNode;
  /** Pie del aside derecho */
  rightFooter?: React.ReactNode;
  /** Título accesible del aside derecho */
  rightTitle?: string;
  /** Icono representativo del aside derecho */
  rightIcon?: React.ReactNode;
  /** Ancho del panel derecho en tailwind (por defecto w-80 md:w-96) */
  rightWidthClass?: string;

  /** Estado inicial del panel izquierdo (por defecto true) */
  defaultLeftOpen?: boolean;
  /** Estado inicial del panel derecho (por defecto true si hay rightContent) */
  defaultRightOpen?: boolean;
  /** Prefijo para recordar el estado de colapso en localStorage */
  storageKeyPrefix?: string;
  /** Callback al alternar panel izquierdo */
  onLeftToggle?: (open: boolean) => void;
  /** Callback al alternar panel derecho */
  onRightToggle?: (open: boolean) => void;
}

export function ThreeColumnLayout({
  leftHeader,
  leftContent,
  leftFooter,
  leftTitle = 'Navegación',
  leftIcon,
  leftWidthClass = 'w-72 lg:w-80',

  centerHeader,
  centerActions,
  children,
  centerFooter,

  rightHeader,
  rightContent,
  rightFooter,
  rightTitle = 'Herramientas y Recursos',
  rightIcon,
  rightWidthClass = 'w-80 lg:w-96',

  defaultLeftOpen = true,
  defaultRightOpen = false,
  storageKeyPrefix = 'aula:layout',
  onLeftToggle,
  onRightToggle,
}: ThreeColumnLayoutProps) {
  const [leftOpen, setLeftOpen] = useState(defaultLeftOpen);
  const [rightOpen, setRightOpen] = useState(defaultRightOpen && Boolean(rightContent));
  const [isMobile, setIsMobile] = useState(false);
  const [mobileDrawer, setMobileDrawer] = useState<'none' | 'left' | 'right'>('none');

  const hasRightContent = Boolean(rightContent);

  // Inicializar estado guardado en localStorage
  useEffect(() => {
    try {
      const savedLeft = localStorage.getItem(`${storageKeyPrefix}:left`);
      if (savedLeft !== null) {
        setLeftOpen(savedLeft === 'true');
      }
      const savedRight = localStorage.getItem(`${storageKeyPrefix}:right`);
      if (savedRight !== null) {
        setRightOpen(savedRight === 'true' && hasRightContent);
      }
    } catch {}

    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    checkMobile();
    window.addEventListener('resize', checkMobile);
    return () => window.removeEventListener('resize', checkMobile);
  }, [storageKeyPrefix, hasRightContent]);

  const toggleLeft = useCallback(() => {
    if (isMobile) {
      setMobileDrawer((prev) => (prev === 'left' ? 'none' : 'left'));
      return;
    }
    setLeftOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(`${storageKeyPrefix}:left`, String(next));
      } catch {}
      onLeftToggle?.(next);
      return next;
    });
  }, [isMobile, storageKeyPrefix, onLeftToggle]);

  const toggleRight = useCallback(() => {
    if (!hasRightContent) return;
    if (isMobile) {
      setMobileDrawer((prev) => (prev === 'right' ? 'none' : 'right'));
      return;
    }
    setRightOpen((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(`${storageKeyPrefix}:right`, String(next));
      } catch {}
      onRightToggle?.(next);
      return next;
    });
  }, [hasRightContent, isMobile, storageKeyPrefix, onRightToggle]);

  // Atajos de teclado para alternar paneles: Ctrl+[ (izq) y Ctrl+] (der)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === '[') {
        e.preventDefault();
        toggleLeft();
      } else if ((e.ctrlKey || e.metaKey) && e.key === ']') {
        e.preventDefault();
        toggleRight();
      } else if (e.key === 'Escape' && mobileDrawer !== 'none') {
        setMobileDrawer('none');
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [mobileDrawer, toggleLeft, toggleRight]);

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[var(--background)] text-[var(--foreground)]">
      {/* =========================================================================
          ASIDE IZQUIERDO (Desktop)
         ========================================================================= */}
      <aside
        aria-label={leftTitle}
        className={`hidden lg:flex flex-col border-r border-[var(--border)] bg-white dark:bg-[#101e37] transition-[width,transform] duration-200 ease-in-out shrink-0 overflow-hidden ${
          leftOpen ? leftWidthClass : 'w-0 border-r-0'
        }`}
      >
        {leftOpen && (
          <div className="flex flex-col h-full w-full min-w-[18rem]">
            {/* Header del Aside Izquierdo */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)] bg-slate-50/50 dark:bg-[#14274c]/50">
              <div className="flex items-center gap-2 font-medium text-xs text-slate-700 dark:text-slate-200 truncate">
                {leftIcon}
                <span className="truncate">{leftTitle}</span>
              </div>
              <button
                type="button"
                onClick={toggleLeft}
                className="p-1 rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/50 transition-colors"
                title="Colapsar panel izquierdo (Ctrl+[)"
                aria-label="Colapsar panel izquierdo"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
            </div>

            {leftHeader && (
              <div className="px-4 py-2 border-b border-[var(--border)] bg-white dark:bg-[#101e37]">
                {leftHeader}
              </div>
            )}

            {/* Contenido scrolleable */}
            <div className="flex-1 overflow-y-auto overflow-x-hidden p-2">{leftContent}</div>

            {/* Footer opcional */}
            {leftFooter && (
              <div className="p-3 border-t border-[var(--border)] bg-slate-50/50 dark:bg-[#14274c]/30">
                {leftFooter}
              </div>
            )}
          </div>
        )}
      </aside>

      {/* =========================================================================
          BOTÓN FLOTANTE PARA REABRIR ASIDE IZQUIERDO (Desktop cuando está cerrado)
         ========================================================================= */}
      {!leftOpen && !isMobile && (
        <div className="hidden lg:flex flex-col items-center justify-start border-r border-[var(--border)] bg-white dark:bg-[#101e37] py-3 px-1 z-10 shrink-0">
          <button
            type="button"
            onClick={toggleLeft}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-xs"
            title="Expandir panel izquierdo (Ctrl+[)"
            aria-label="Expandir panel izquierdo"
          >
            <PanelLeftOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* =========================================================================
          LIENZO CENTRAL (Foco principal)
         ========================================================================= */}
      <main className="flex flex-1 flex-col min-w-0 h-full overflow-hidden relative">
        {/* Barra superior del lienzo central */}
        <header className="flex items-center justify-between px-4 py-2.5 border-b border-[var(--border)] bg-white/80 dark:bg-[#142136]/80 backdrop-blur-xs z-10 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            {/* Botón menú móvil si es pantalla pequeña */}
            <button
              type="button"
              onClick={toggleLeft}
              className="lg:hidden p-1.5 rounded-md text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
              aria-label="Abrir navegación"
            >
              <PanelLeftOpen className="w-4 h-4" />
            </button>

            {/* Contenido libre del encabezado central (Breadcrumb / Título) */}
            <div className="truncate text-xs font-medium text-slate-700 dark:text-slate-200">
              {centerHeader}
            </div>
          </div>

          {/* Acciones de la barra superior derecha */}
          <div className="flex items-center gap-1.5 shrink-0">
            {centerActions}
            {rightContent && (
              <button
                type="button"
                onClick={toggleRight}
                className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium transition-colors border ${
                  rightOpen
                    ? 'bg-amber-100/70 border-amber-300 text-amber-900 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-200'
                    : 'bg-slate-50 dark:bg-slate-800 border-[var(--border)] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
                title="Alternar panel de recursos y herramientas (Ctrl+])"
                aria-label="Alternar panel de recursos y herramientas"
              >
                {rightIcon ?? <PanelRightOpen className="w-3.5 h-3.5" />}
                <span className="hidden sm:inline">{rightTitle}</span>
              </button>
            )}
          </div>
        </header>

        {/* Área del lienzo scrolleable con foco absoluto */}
        <div className="flex-1 overflow-y-auto overflow-x-hidden p-4 md:p-6 lg:p-8">{children}</div>

        {/* Footer del lienzo central */}
        {centerFooter && (
          <footer className="border-t border-[var(--border)] bg-white/70 dark:bg-[#142136]/70 px-4 py-2 shrink-0">
            {centerFooter}
          </footer>
        )}
      </main>

      {/* =========================================================================
          BOTÓN FLOTANTE PARA REABRIR ASIDE DERECHO (Desktop cuando está cerrado)
         ========================================================================= */}
      {rightContent && !rightOpen && !isMobile && (
        <div className="hidden lg:flex flex-col items-center justify-start border-l border-[var(--border)] bg-white dark:bg-[#101e37] py-3 px-1 z-10 shrink-0">
          <button
            type="button"
            onClick={toggleRight}
            className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors shadow-xs"
            title="Expandir panel derecho (Ctrl+])"
            aria-label="Expandir panel derecho"
          >
            <PanelRightOpen className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* =========================================================================
          ASIDE DERECHO (Desktop)
         ========================================================================= */}
      {rightContent && (
        <aside
          aria-label={rightTitle}
          className={`hidden lg:flex flex-col border-l border-[var(--border)] bg-white dark:bg-[#101e37] transition-[width,transform] duration-200 ease-in-out shrink-0 overflow-hidden ${
            rightOpen ? rightWidthClass : 'w-0 border-l-0'
          }`}
        >
          {rightOpen && (
            <div className="flex flex-col h-full w-full min-w-[20rem]">
              {/* Header del Aside Derecho */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-[var(--border)] bg-slate-50/50 dark:bg-[#14274c]/50">
                <div className="flex items-center gap-2 font-medium text-xs text-slate-700 dark:text-slate-200 truncate">
                  {rightIcon}
                  <span className="truncate">{rightTitle}</span>
                </div>
                <button
                  type="button"
                  onClick={toggleRight}
                  className="p-1 rounded text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/50 dark:hover:bg-slate-700/50 transition-colors"
                  title="Colapsar panel derecho (Ctrl+])"
                  aria-label="Colapsar panel derecho"
                >
                  <PanelRightClose className="w-4 h-4" />
                </button>
              </div>

              {rightHeader && (
                <div className="px-4 py-2 border-b border-[var(--border)] bg-white dark:bg-[#101e37]">
                  {rightHeader}
                </div>
              )}

              {/* Contenido scrolleable de recursos / herramientas */}
              <div className="flex-1 overflow-y-auto overflow-x-hidden p-3">{rightContent}</div>

              {/* Footer opcional */}
              {rightFooter && (
                <div className="p-3 border-t border-[var(--border)] bg-slate-50/50 dark:bg-[#14274c]/30">
                  {rightFooter}
                </div>
              )}
            </div>
          )}
        </aside>
      )}

      {/* =========================================================================
          DRAWERS MÓVILES / OVERLAYS CON BACKDROP (Pantallas < 1024px)
         ========================================================================= */}
      {isMobile && mobileDrawer !== 'none' && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          {/* Backdrop oscurecido con clic para cerrar */}
          <div
            className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-in fade-in"
            onClick={() => setMobileDrawer('none')}
            aria-hidden="true"
          />

          {/* Drawer Izquierdo */}
          {mobileDrawer === 'left' && (
            <div className="relative flex flex-col w-5/6 max-w-sm h-full bg-white dark:bg-[#101e37] shadow-2xl z-10 animate-in slide-in-from-left duration-200">
              <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
                <span className="font-semibold text-sm">{leftTitle}</span>
                <button
                  type="button"
                  onClick={() => setMobileDrawer('none')}
                  className="p-1 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {leftHeader && (
                <div className="p-3 border-b border-[var(--border)]">{leftHeader}</div>
              )}
              <div className="flex-1 overflow-y-auto p-3">{leftContent}</div>
              {leftFooter && (
                <div className="p-3 border-t border-[var(--border)]">{leftFooter}</div>
              )}
            </div>
          )}

          {/* Drawer Derecho */}
          {mobileDrawer === 'right' && (
            <div className="relative ml-auto flex flex-col w-5/6 max-w-sm h-full bg-white dark:bg-[#101e37] shadow-2xl z-10 animate-in slide-in-from-right duration-200">
              <div className="flex items-center justify-between p-4 border-b border-[var(--border)]">
                <span className="font-semibold text-sm">{rightTitle}</span>
                <button
                  type="button"
                  onClick={() => setMobileDrawer('none')}
                  className="p-1 rounded-md text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              {rightHeader && (
                <div className="p-3 border-b border-[var(--border)]">{rightHeader}</div>
              )}
              <div className="flex-1 overflow-y-auto p-3">{rightContent}</div>
              {rightFooter && (
                <div className="p-3 border-t border-[var(--border)]">{rightFooter}</div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
