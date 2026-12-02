'use client';

import React, { useState } from 'react';
import { X, Upload, Globe, FileText, CheckCircle2 } from 'lucide-react';
import { toast } from 'sonner';
import type { Lesson } from '@/features/catalog/model/types';

export interface AddResourceModalProps {
  subjectId: string;
  lessons: Lesson[];
  initialLessonId?: string | null;
  onClose: () => void;
  onSuccess: () => void;
}

export function AddResourceModal({
  subjectId,
  lessons,
  initialLessonId,
  onClose,
  onSuccess,
}: AddResourceModalProps) {
  const [type, setType] = useState<'file' | 'link'>('file');
  const [scope, setScope] = useState<'subject' | 'lesson'>(initialLessonId ? 'lesson' : 'subject');
  const [lessonId, setLessonId] = useState<string>(initialLessonId || (lessons[0]?.id ?? ''));
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [url, setUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      toast.error('Introduce un título para el recurso.');
      return;
    }

    setLoading(true);
    try {
      const targetLessonId = scope === 'lesson' ? lessonId : null;

      if (type === 'file') {
        if (!file) {
          toast.error('Selecciona un archivo.');
          setLoading(false);
          return;
        }

        const formData = new FormData();
        formData.append('file', file);
        formData.append('subjectId', subjectId);
        if (targetLessonId) formData.append('lessonId', targetLessonId);
        formData.append('title', title.trim());
        if (description.trim()) formData.append('description', description.trim());

        const res = await fetch('/api/instructor/upload-resource', {
          method: 'POST',
          body: formData,
        });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Error al subir archivo');
        }
      } else {
        if (!url.trim()) {
          toast.error('Introduce la URL del enlace.');
          setLoading(false);
          return;
        }

        const res = await fetch('/api/admin', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'saveSupportResource',
            subjectId,
            lessonId: targetLessonId,
            type: 'link',
            title: title.trim(),
            description: description.trim() || undefined,
            url: url.trim(),
          }),
        });

        if (!res.ok) {
          const err = await res.json();
          throw new Error(err.error || 'Error al guardar enlace');
        }
      }

      toast.success('Recurso añadido exitosamente.');
      onSuccess();
      onClose();
    } catch (err: any) {
      toast.error(err.message || 'No se pudo guardar el recurso.');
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
      <div className="relative w-full max-w-lg rounded-2xl bg-white dark:bg-[#101e37] border border-[var(--border)] shadow-2xl z-10 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--border)] bg-slate-50/50 dark:bg-[#14274c]/50">
          <div className="flex items-center gap-2">
            <Upload className="w-4 h-4 text-amber-500" />
            <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-100">
              Añadir Recurso de Apoyo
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
          {/* Tipo de recurso */}
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Tipo de recurso
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('file')}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border font-medium transition-colors ${
                  type === 'file'
                    ? 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-600'
                    : 'border-[var(--border)] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <FileText className="w-4 h-4" />
                <span>Archivo (PDF, ZIP, etc.)</span>
              </button>
              <button
                type="button"
                onClick={() => setType('link')}
                className={`flex items-center justify-center gap-2 py-2 px-3 rounded-lg border font-medium transition-colors ${
                  type === 'link'
                    ? 'border-amber-500 bg-amber-50 text-amber-900 dark:bg-amber-950/40 dark:text-amber-200 dark:border-amber-600'
                    : 'border-[var(--border)] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                <Globe className="w-4 h-4" />
                <span>Enlace Web Externo</span>
              </button>
            </div>
          </div>

          {/* Ámbito: General vs Clase */}
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1.5">
              Ámbito del recurso
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setScope('subject')}
                className={`py-2 px-3 rounded-lg border font-medium text-center transition-colors ${
                  scope === 'subject'
                    ? 'border-blue-500 bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:text-blue-200 dark:border-blue-600'
                    : 'border-[var(--border)] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                General de la asignatura
              </button>
              <button
                type="button"
                onClick={() => setScope('lesson')}
                className={`py-2 px-3 rounded-lg border font-medium text-center transition-colors ${
                  scope === 'lesson'
                    ? 'border-blue-500 bg-blue-50 text-blue-900 dark:bg-blue-950/40 dark:text-blue-200 dark:border-blue-600'
                    : 'border-[var(--border)] text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                Asociado a una clase
              </button>
            </div>
          </div>

          {/* Selector de clase si es ámbito de lección */}
          {scope === 'lesson' && (
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Clase asociada
              </label>
              <select
                value={lessonId}
                onChange={(e) => setLessonId(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
              >
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.title}
                  </option>
                ))}
              </select>
            </div>
          )}

          {/* Título */}
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Título descriptivo *
            </label>
            <input
              type="text"
              required
              placeholder="Ej: Guía de Ejercicios N° 1, Repositorio GitHub, etc."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Archivo o Enlace según tipo */}
          {type === 'file' ? (
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                Archivo para subir *
              </label>
              <input
                type="file"
                required
                onChange={(e) => setFile(e.target.files?.[0] ?? null)}
                className="w-full text-xs text-slate-500 file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-amber-100 file:text-amber-900 hover:file:bg-amber-200 dark:file:bg-amber-950/60 dark:file:text-amber-300 cursor-pointer"
              />
            </div>
          ) : (
            <div>
              <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
                URL del enlace *
              </label>
              <input
                type="url"
                required
                placeholder="https://ejemplo.com/recurso"
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
              />
            </div>
          )}

          {/* Descripción */}
          <div>
            <label className="block font-medium text-slate-700 dark:text-slate-300 mb-1">
              Descripción o instrucciones (opcional)
            </label>
            <textarea
              rows={2}
              placeholder="Notas breves sobre cómo usar este material..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-[var(--border)] bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-200 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {/* Botones de acción */}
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
              className="px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold shadow-xs disabled:opacity-50"
            >
              {loading ? 'Guardando...' : 'Guardar Recurso'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
