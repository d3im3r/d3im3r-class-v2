'use client';

import React, { useState } from 'react';
import { X, Users, Sparkles, Calendar, KeyRound } from 'lucide-react';
import { toast } from 'sonner';

export interface CreateCohortModalProps {
  subjectId: string;
  subjectCode: string;
  onClose: () => void;
  onSuccess: (newGroupId: string) => void;
}

export function CreateCohortModal({
  subjectId,
  subjectCode,
  onClose,
  onSuccess,
}: CreateCohortModalProps) {
  const defaultYear = new Date().getFullYear();
  const [name, setName] = useState('');
  const [code, setCode] = useState(
    `${subjectCode.toUpperCase()}-${defaultYear}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`
  );
  const [startDate, setStartDate] = useState(new Date().toISOString().split('T')[0]);
  const [endDate, setEndDate] = useState(
    new Date(Date.now() + 86400000 * 90).toISOString().split('T')[0] // +90 días por defecto
  );
  const [loading, setLoading] = useState(false);

  const generateNewCode = () => {
    setCode(
      `${subjectCode.toUpperCase()}-${defaultYear}-${Math.random().toString(36).substring(2, 6).toUpperCase()}`
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Introduce un nombre para el grupo o cohorte.');
      return;
    }
    if (!code.trim()) {
      toast.error('Introduce un código de inscripción para el grupo.');
      return;
    }

    if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
      toast.error('La fecha de inicio no puede ser posterior a la fecha de fin.');
      return;
    }

    setLoading(true);
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'createGroup',
          subjectId,
          name: name.trim(),
          code: code.trim().toUpperCase(),
          startDate: startDate ? new Date(`${startDate}T00:00:00.000Z`).toISOString() : null,
          endDate: endDate ? new Date(`${endDate}T23:59:59.999Z`).toISOString() : null,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al crear la cohorte');
      }

      toast.success(`Cohorte «${name}» creada con éxito 🎉`);
      onSuccess(data.result?.id ?? data.id ?? '');
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'No se pudo crear la cohorte.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-[#101e37] border border-[var(--border)] shadow-2xl z-10 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)] bg-slate-50/50 dark:bg-[#14274c]/50">
          <div className="flex items-center gap-2">
            <Users className="w-4 h-4 text-blue-500" />
            <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-100">
              Crear Nueva Cohorte / Grupo
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-xs">
          {/* Nombre de la cohorte */}
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Nombre de la cohorte / grupo *
            </label>
            <input
              type="text"
              required
              placeholder="Ej: Semestre 2026-1 / Ficha 284102, Grupo Noche..."
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {/* Código de inscripción */}
          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="font-medium text-slate-700 dark:text-slate-300">
                Código de inscripción único *
              </label>
              <button
                type="button"
                onClick={generateNewCode}
                className="text-[11px] text-blue-600 dark:text-blue-400 hover:underline flex items-center gap-1"
              >
                <Sparkles className="w-3 h-3" />
                <span>Generar otro</span>
              </button>
            </div>
            <div className="relative">
              <input
                type="text"
                required
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full pl-9 pr-3 py-2 font-mono uppercase font-semibold tracking-wider rounded-lg border border-[var(--border)] bg-slate-50 dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
              <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            </div>
            <p className="text-[10px] text-slate-400 dark:text-slate-500 mt-1">
              Los estudiantes ingresarán este código para unirse a este grupo.
            </p>
          </div>

          {/* Fechas de inicio y fin */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Fecha de inicio *
              </label>
              <input
                type="date"
                required
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Fecha de fin (expiración) *
              </label>
              <input
                type="date"
                required
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {/* Botones */}
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-[var(--border)]">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-lg border border-[var(--border)] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold shadow-xs disabled:opacity-50"
            >
              {loading ? 'Creando...' : 'Crear Cohorte'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
