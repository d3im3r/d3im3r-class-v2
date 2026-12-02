'use client';

import React, { useState } from 'react';
import { X, KeyRound, Sparkles, CheckCircle2, ArrowRight } from 'lucide-react';
import { toast } from 'sonner';
import { fireCelebration } from '@/lib/confetti';

export interface StudentCodeEnrollModalProps {
  initialCode?: string;
  onClose: () => void;
  onSuccess: (data: { groupId: string; subjectId: string; groupName: string }) => void;
}

export function StudentCodeEnrollModal({
  initialCode = '',
  onClose,
  onSuccess,
}: StudentCodeEnrollModalProps) {
  const [code, setCode] = useState(initialCode);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = code.trim().toUpperCase();
    if (!cleanCode) {
      toast.error('Por favor introduce el código de tu cohorte.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'joinGroupByCode',
          code: cleanCode,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Código de inscripción no válido');
      }

      fireCelebration();
      toast.success(`¡Te has inscrito exitosamente en «${data.groupName}»! 🎓🎉`, {
        description: 'La asignatura y sus clases ya están disponibles en tu catálogo.',
      });
      onSuccess(data);
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'No se pudo realizar la inscripción con ese código.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity animate-in fade-in"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-[#101e37] border border-[var(--border)] shadow-2xl z-10 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)] bg-gradient-to-r from-blue-50 to-indigo-50 dark:from-[#14274c]/70 dark:to-[#192f58]/70">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-blue-600 text-white">
              <KeyRound className="w-4 h-4" />
            </div>
            <div>
              <h3 className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                Inscripción con Código de Cohorte
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Acceso a grupo y clases programadas
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            Ingresa el código que te proporcionó tu instructor para unirte a tu cohorte académica y
            acceder al calendario de clases.
          </p>

          <div>
            <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
              Código de la cohorte
            </label>
            <div className="relative">
              <input
                type="text"
                required
                autoFocus
                placeholder="EJ: DW-2026A"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full px-4 py-2.5 font-mono text-base uppercase font-bold tracking-widest text-center rounded-xl border border-[var(--border)] bg-slate-50 dark:bg-slate-800/80 text-blue-900 dark:text-blue-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white dark:focus:bg-slate-800"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-xl border border-[var(--border)] text-xs text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="flex items-center gap-1.5 px-5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs shadow-xs disabled:opacity-50 transition-colors"
            >
              <span>{loading ? 'Validando...' : 'Inscribirme ahora'}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
