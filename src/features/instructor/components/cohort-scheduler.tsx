'use client';

import React, { useState } from 'react';
import {
  Calendar,
  Clock,
  Sparkles,
  Lock,
  Unlock,
  Copy,
  Check,
  CalendarRange,
  Layers,
  ChevronRight,
  Save,
  CheckCircle2,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import type { SubjectGroup, GroupLessonRelease, Lesson } from '@/features/catalog/model/types';

export interface CohortSchedulerProps {
  cohort: SubjectGroup;
  lessons: Lesson[];
  releases: GroupLessonRelease[];
  onReleasesUpdated: () => void;
}

const DAYS = [
  { id: 1, label: 'Lunes', short: 'L' },
  { id: 2, label: 'Martes', short: 'M' },
  { id: 3, label: 'Miércoles', short: 'X' },
  { id: 4, label: 'Jueves', short: 'J' },
  { id: 5, label: 'Viernes', short: 'V' },
  { id: 6, label: 'Sábado', short: 'S' },
  { id: 0, label: 'Domingo', short: 'D' },
];

export function CohortScheduler({
  cohort,
  lessons,
  releases,
  onReleasesUpdated,
}: CohortSchedulerProps) {
  // Estado para el asistente de cadencia semanal
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 3]); // Lunes y Miércoles por defecto
  const [timeOfDay, setTimeOfDay] = useState('08:00');
  const [wizardStartDate, setWizardStartDate] = useState(
    cohort.startDate
      ? new Date(cohort.startDate).toISOString().split('T')[0]
      : new Date().toISOString().split('T')[0]
  );
  const [generating, setGenerating] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  // Mapear releases por lessonId
  const releasesByLesson = new Map<string, GroupLessonRelease>();
  for (const r of releases.filter((rel) => rel.groupId === cohort.id)) {
    releasesByLesson.set(r.lessonId, r);
  }

  // Toggle de días en el asistente
  const toggleDay = (dayId: number) => {
    setSelectedDays((prev) =>
      prev.includes(dayId) ? prev.filter((d) => d !== dayId) : [...prev, dayId]
    );
  };

  // Copiar código de inscripción
  const copyCode = () => {
    if (!cohort.code) return;
    navigator.clipboard.writeText(cohort.code);
    setCopiedCode(true);
    toast.success('Código de inscripción copiado al portapapeles.');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  // Ejecutar el generador automático de fechas
  const handleGenerateSchedule = async () => {
    if (selectedDays.length === 0) {
      toast.error('Selecciona al menos un día de la semana para impartir clases.');
      return;
    }
    setGenerating(true);
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'generateGroupDripSchedule',
          groupId: cohort.id,
          startDate: wizardStartDate,
          daysOfWeek: selectedDays,
          timeOfDay,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Error al proyectar el calendario');
      }

      toast.success(
        `¡Calendario proyectado! Se programaron ${data.result?.releases?.length ?? data.releases?.length ?? lessons.length} clases con candado progresivo.`
      );
      onReleasesUpdated();
    } catch (err: any) {
      toast.error(err.message || 'No se pudo generar la programación.');
    } finally {
      setGenerating(false);
    }
  };

  // Ajuste fino individual de una clase
  const handleUpdateSingleRelease = async (lessonId: string, newDateIso: string | null) => {
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'setGroupLessonRelease',
          groupId: cohort.id,
          lessonId,
          status: newDateIso ? 'published' : 'inherit',
          publishAt: newDateIso,
        }),
      });

      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.error || 'Error al actualizar fecha');
      }

      toast.success('Fecha de apertura actualizada.');
      onReleasesUpdated();
    } catch (err: any) {
      toast.error(err.message || 'Error al guardar la fecha.');
    }
  };

  const formatDateDisplay = (isoStr?: string | null) => {
    if (!isoStr) return 'Sin fecha (Siempre abierta)';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    return d.toLocaleString('es-CO', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const toInputDatetime = (isoStr?: string | null) => {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return '';
      // Retorna formato YYYY-MM-DDTHH:mm
      return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    } catch {
      return '';
    }
  };

  return (
    <div className="flex flex-col gap-6 max-w-5xl mx-auto">
      {/* Banner de la Cohorte activa */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-2xl bg-gradient-to-r from-blue-900 to-indigo-950 text-white shadow-md">
        <div>
          <div className="flex items-center gap-2 text-xs text-blue-200 mb-1">
            <Users className="w-4 h-4 text-amber-400" />
            <span>Cohorte en curso</span>
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
            <span className="text-emerald-300 font-semibold">
              {cohort.isActive !== false ? 'Activa' : 'Inactiva'}
            </span>
          </div>
          <h2 className="text-xl md:text-2xl font-bold tracking-tight">{cohort.name}</h2>
          <div className="flex items-center gap-4 text-xs text-blue-200 mt-2">
            <span className="flex items-center gap-1.5">
              <CalendarRange className="w-3.5 h-3.5" />
              {cohort.startDate
                ? new Date(cohort.startDate).toLocaleDateString()
                : 'Inicio libre'}{' '}
              ─── {cohort.endDate ? new Date(cohort.endDate).toLocaleDateString() : 'Sin fecha fin'}
            </span>
            <span>•</span>
            <span>{cohort.memberCount ?? 0} estudiantes matriculados</span>
          </div>
        </div>

        {/* Código de inscripción rápido */}
        {cohort.code && (
          <div className="flex flex-col items-start md:items-end gap-1 shrink-0 bg-white/10 backdrop-blur-xs p-3 rounded-xl border border-white/15">
            <span className="text-[10px] text-blue-200 font-medium">
              Código de auto-inscripción
            </span>
            <div className="flex items-center gap-2">
              <span className="font-mono text-base font-bold text-amber-300 tracking-wider">
                {cohort.code}
              </span>
              <button
                type="button"
                onClick={copyCode}
                className="p-1.5 rounded-lg bg-white/20 hover:bg-white/30 text-white transition-colors"
                title="Copiar código para los alumnos"
              >
                {copiedCode ? (
                  <Check className="w-4 h-4 text-emerald-300" />
                ) : (
                  <Copy className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Asistente Híbrido de Programación (Weekly Cadence Wizard) */}
      <div className="p-5 rounded-2xl border border-[var(--border)] bg-white dark:bg-slate-900 shadow-xs">
        <div className="flex items-center gap-2 mb-3">
          <Sparkles className="w-4 h-4 text-amber-500" />
          <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-100">
            Asistente de Programación Rápida (Cadencia Semanal)
          </h3>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
          Selecciona los días y el horario de tus sesiones semanales. El asistente calculará y
          asignará automáticamente las fechas de apertura para cada una de las{' '}
          <strong>{lessons.length} clases</strong> del curso.
        </p>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          {/* Selector de días de la semana */}
          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">
              Días de clase en la semana (ej: 1, 2 o 3 sesiones)
            </label>
            <div className="flex flex-wrap gap-2">
              {DAYS.map((day) => {
                const active = selectedDays.includes(day.id);
                return (
                  <button
                    key={day.id}
                    type="button"
                    onClick={() => toggleDay(day.id)}
                    className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      active
                        ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                        : 'bg-slate-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-[var(--border)] hover:bg-slate-100'
                    }`}
                  >
                    <span className="w-4 h-4 rounded-full bg-white/20 flex items-center justify-center text-[10px]">
                      {day.short}
                    </span>
                    <span>{day.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Fecha de inicio y hora */}
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                A partir de
              </label>
              <input
                type="date"
                value={wizardStartDate}
                onChange={(e) => setWizardStartDate(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-white dark:bg-slate-800 text-xs"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Hora de clase
              </label>
              <input
                type="time"
                value={timeOfDay}
                onChange={(e) => setTimeOfDay(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-white dark:bg-slate-800 text-xs"
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end pt-3 border-t border-[var(--border)]">
          <button
            type="button"
            onClick={handleGenerateSchedule}
            disabled={generating}
            className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs transition-colors shadow-xs disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            <span>{generating ? 'Calculando fechas...' : 'Proyectar Calendario Automático'}</span>
          </button>
        </div>
      </div>

      {/* Lista y Timeline de Clases con Candados */}
      <div className="rounded-2xl border border-[var(--border)] bg-white dark:bg-slate-900 overflow-hidden shadow-xs">
        <div className="flex items-center justify-between p-4 border-b border-[var(--border)] bg-slate-50/70 dark:bg-slate-800/70">
          <div className="flex items-center gap-2">
            <Calendar className="w-4 h-4 text-blue-500" />
            <h3 className="font-semibold text-sm text-slate-800 dark:text-slate-100">
              Cronograma de Liberación Progresiva ({lessons.length} Clases)
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Ajusta fechas individuales para feriados o reprogramaciones
          </span>
        </div>

        <div className="divide-y divide-[var(--border)]">
          {lessons.map((lesson, idx) => {
            const rel = releasesByLesson.get(lesson.id);
            const publishAt = rel?.publishAt ?? lesson.publishAt;
            const isLocked =
              Boolean(publishAt) &&
              !isNaN(new Date(publishAt!).getTime()) &&
              Date.now() < new Date(publishAt!).getTime();

            return (
              <div
                key={lesson.id}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
              >
                {/* Info de la clase */}
                <div className="flex items-start gap-3 min-w-0">
                  <span className="w-6 h-6 rounded-full bg-slate-100 dark:bg-slate-800 border border-[var(--border)] flex items-center justify-center font-mono text-xs font-bold text-slate-500 shrink-0">
                    {idx + 1}
                  </span>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-xs text-slate-800 dark:text-slate-100 truncate block">
                        {lesson.title}
                      </span>
                      {isLocked ? (
                        <span className="flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-200 dark:border-amber-800 shrink-0">
                          <Lock className="w-3 h-3" />
                          <span>Bloqueada con candado</span>
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 shrink-0">
                          <Unlock className="w-3 h-3" />
                          <span>Abierta a estudiantes</span>
                        </span>
                      )}
                    </div>
                    {lesson.subtitle && (
                      <p className="text-[11px] text-slate-400 dark:text-slate-500 truncate mt-0.5">
                        {lesson.subtitle}
                      </p>
                    )}
                  </div>
                </div>

                {/* Selector de fecha / Candado */}
                <div className="flex items-center gap-2 shrink-0 self-end sm:self-center">
                  <div className="flex items-center gap-2">
                    <input
                      type="datetime-local"
                      value={toInputDatetime(publishAt)}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (!val) {
                          handleUpdateSingleRelease(lesson.id, null);
                          return;
                        }
                        const parsed = new Date(val);
                        if (Number.isNaN(parsed.getTime())) return;
                        handleUpdateSingleRelease(lesson.id, parsed.toISOString());
                      }}
                      className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-slate-50 dark:bg-slate-800 text-xs text-slate-700 dark:text-slate-200 focus:outline-none focus:ring-1 focus:ring-blue-500"
                    />
                    {publishAt && (
                      <button
                        type="button"
                        onClick={() => handleUpdateSingleRelease(lesson.id, null)}
                        className="text-[10px] text-slate-400 hover:text-rose-500 underline"
                        title="Quitar candado (abrir inmediatamente)"
                      >
                        Quitar
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
