'use client';

import React, { useState } from 'react';
import {
  BookOpen,
  Users,
  Layers,
  Plus,
  ArrowLeft,
  Eye,
  GraduationCap,
  Wrench,
  FileText,
  CheckCircle2,
  BarChart3,
  Megaphone,
} from 'lucide-react';
import { toast } from 'sonner';
import { ThreeColumnLayout } from '@/shared/components/three-column-layout';
import { SupportResourcesPanel } from '@/shared/components/support-resources-panel';
import { RefreshButton } from '@/shared/components/refresh-button';
import { RoleHelpButton } from '@/shared/components/role-help-button';
import { StatWidget } from '@/components/ui/stat-widget';
import { ProgressTrackerCard } from '@/components/ui/progress-tracker-card';
import { SpotlightCard } from '@/components/ui/spotlight-card';
import { ToolsHub } from '@/features/tools/components/tools-hub';
import { CourseAnalyticsPanel } from '@/features/analytics/components/course-analytics-panel';
import { AnnouncementManager } from '@/features/announcements/components/announcement-manager';
import { useAppRefresh } from '@/lib/app-refresh';
import { CurriculumTree } from './curriculum-tree';
import { CohortScheduler } from './cohort-scheduler';
import { AddResourceModal } from './add-resource-modal';
import { CreateCohortModal } from './create-cohort-modal';
import type {
  Institution,
  Subject,
  Lesson,
  SubjectGroup,
  GroupLessonRelease,
  SupportResource,
} from '@/features/catalog/model/types';
import type { User } from '@/features/auth/types';

export interface InstructorStudioProps {
  initialSnapshot: {
    institutions: Institution[];
    subjects: Subject[];
    lessons: any[];
    groups?: SubjectGroup[];
    groupMembers?: { groupId: string; userId: string; subjectId: string }[];
    groupLessonReleases?: GroupLessonRelease[];
    supportResources?: SupportResource[];
    enrollments?: { userId: string; subjectId: string }[];
    bans?: { userId: string; subjectId: string }[];
    users?: any[];
  };
  user: User;
}

export function InstructorStudio({ initialSnapshot, user }: InstructorStudioProps) {
  const [snapshot, setSnapshot] = useState(initialSnapshot);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    snapshot.subjects[0]?.id ?? ''
  );
  const [activeTab, setActiveTab] = useState<
    'curriculum' | 'cohorts' | 'analytics' | 'announcements' | 'tools'
  >('curriculum');
  const [selectedLessonId, setSelectedLessonId] = useState<string | null>(null);
  const [selectedGroupId, setSelectedGroupId] = useState<string | null>(null);

  // Modales
  const [showAddResource, setShowAddResource] = useState(false);
  const [showCreateCohort, setShowCreateCohort] = useState(false);
  const [resourceTargetLessonId, setResourceTargetLessonId] = useState<string | null>(null);

  // Asignatura activa
  const currentSubject =
    snapshot.subjects.find((s) => s.id === selectedSubjectId) || snapshot.subjects[0];

  // Lecciones de la asignatura activa
  const currentLessons: Lesson[] = snapshot.lessons
    .filter((l) => l.subjectId === currentSubject?.id)
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  // Grupos / Cohortes de la asignatura activa
  const currentCohorts: SubjectGroup[] = (snapshot.groups ?? []).filter(
    (g) => g.subjectId === currentSubject?.id
  );

  // Recursos de la asignatura activa
  const currentResources: SupportResource[] = (snapshot.supportResources ?? []).filter(
    (r) => r.subjectId === currentSubject?.id
  );

  // Cohorte seleccionada
  const activeCohort = currentCohorts.find((g) => g.id === selectedGroupId) || currentCohorts[0];

  // Lección seleccionada
  const activeLesson = currentLessons.find((l) => l.id === selectedLessonId);

  // Refrescar snapshot desde el servidor
  const refreshSnapshot = async () => {
    try {
      const res = await fetch('/api/admin', { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const updated = await res.json();
      setSnapshot(updated);
    } catch {
      toast.error('Error al actualizar datos.');
    }
  };

  useAppRefresh(refreshSnapshot);

  const publishedLessonsCount = currentLessons.filter((l) => l.status === 'published').length;
  const publishedPct =
    currentLessons.length > 0
      ? Math.round((publishedLessonsCount / currentLessons.length) * 100)
      : 0;

  // Reordenar lección
  const handleMoveLesson = async (lessonId: string, direction: 'up' | 'down') => {
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'moveLesson',
          lessonId,
          direction,
        }),
      });
      if (!res.ok) throw new Error();
      toast.success('Orden de clases actualizado.');
      await refreshSnapshot();
    } catch {
      toast.error('No se pudo reordenar la clase.');
    }
  };

  // Eliminar recurso de apoyo
  const handleDeleteResource = async (resourceId: string) => {
    if (!confirm('¿Estás seguro de que deseas eliminar este recurso?')) return;
    try {
      const res = await fetch('/api/admin', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'deleteSupportResource',
          id: resourceId,
        }),
      });
      if (!res.ok) throw new Error();
      toast.success('Recurso eliminado.');
      await refreshSnapshot();
    } catch {
      toast.error('Error al eliminar el recurso.');
    }
  };

  return (
    <>
      <ThreeColumnLayout
        storageKeyPrefix="aula:instructor"
        leftTitle="Diseñador Curricular"
        leftIcon={<GraduationCap className="w-4 h-4 text-blue-600 dark:text-blue-400" />}
        leftWidthClass="w-80 lg:w-88"
        // -------------------------------------------------------------
        // ASIDE IZQUIERDO: Selector de Asignatura y Árbol de Contenidos
        // -------------------------------------------------------------
        leftHeader={
          <div className="space-y-3">
            {/* Selector de Asignatura */}
            <div>
              <label className="block text-[11px] font-semibold text-slate-500 uppercase tracking-wider mb-1">
                Asignatura
              </label>
              <select
                value={selectedSubjectId}
                onChange={(e) => {
                  setSelectedSubjectId(e.target.value);
                  setSelectedLessonId(null);
                  setSelectedGroupId(null);
                }}
                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-slate-50 dark:bg-slate-800 text-xs font-semibold text-slate-800 dark:text-slate-100"
              >
                {snapshot.subjects.map((sub) => (
                  <option key={sub.id} value={sub.id}>
                    {sub.name} ({sub.code})
                  </option>
                ))}
              </select>
            </div>

            {/* Pestañas de Modo */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setActiveTab('curriculum')}
                className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                  activeTab === 'curriculum'
                    ? 'bg-white dark:bg-slate-700 text-blue-900 dark:text-blue-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>Contenidos</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('cohorts')}
                className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                  activeTab === 'cohorts'
                    ? 'bg-white dark:bg-slate-700 text-blue-900 dark:text-blue-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Cohortes ({currentCohorts.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('analytics')}
                className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                  activeTab === 'analytics'
                    ? 'bg-white dark:bg-slate-700 text-blue-900 dark:text-blue-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" />
                <span>Analítica</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('tools')}
                className={`flex items-center justify-center gap-1 py-1.5 rounded-lg text-[11px] font-semibold transition-all ${
                  activeTab === 'tools'
                    ? 'bg-white dark:bg-slate-700 text-blue-900 dark:text-blue-100 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                }`}
              >
                <Wrench className="w-3.5 h-3.5" />
                <span>Aula Hub</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('announcements')}
              className={`flex w-full items-center justify-center gap-1.5 rounded-xl border py-1.5 text-[11px] font-semibold transition-all ${
                activeTab === 'announcements'
                  ? 'border-primary bg-primary/10 text-primary'
                  : 'border-[var(--border)] bg-slate-50 text-slate-600 hover:bg-slate-100 dark:bg-slate-800/70 dark:text-slate-300'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              <span>Comunicados por Cohorte</span>
            </button>
          </div>
        }
        leftContent={
          currentSubject ? (
            activeTab === 'tools' ? (
              <div className="space-y-3 p-2">
                <div className="rounded-xl border border-border bg-card p-3.5 text-xs">
                  <p className="font-semibold text-foreground">Dinámicas conectadas al aula</p>
                  <p className="mt-1 leading-relaxed text-muted-foreground">
                    La ruleta y el generador de grupos cargan automáticamente los estudiantes de{' '}
                    <strong>{currentSubject.name}</strong> y sus cohortes.
                  </p>
                </div>
                {currentCohorts.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="px-1 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Cohorte rápida
                    </span>
                    {currentCohorts.map((grp) => (
                      <button
                        key={grp.id}
                        type="button"
                        onClick={() => setSelectedGroupId(grp.id)}
                        className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                          activeCohort?.id === grp.id
                            ? 'border-primary bg-primary/10 font-semibold text-primary'
                            : 'border-border bg-card text-foreground hover:bg-muted/50'
                        }`}
                      >
                        <span className="truncate">{grp.name}</span>
                        <span className="font-mono text-[10px] opacity-75">
                          {grp.memberCount ?? 0}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : activeTab === 'curriculum' ? (
              <CurriculumTree
                subject={currentSubject}
                lessons={currentLessons}
                selectedLessonId={selectedLessonId}
                onSelectLesson={(id) => setSelectedLessonId(id)}
                onAddLesson={(topicId) => {
                  toast.info(
                    'Para importar clases en Beamer, puedes usar el formulario de subida de archivos TeX.'
                  );
                }}
                onMoveLesson={handleMoveLesson}
              />
            ) : (
              <div className="flex flex-col gap-2">
                <div className="flex items-center justify-between px-1 mb-1">
                  <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
                    Grupos Asignados
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCreateCohort(true)}
                    className="flex items-center gap-1 text-xs font-medium text-blue-600 hover:underline"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Nueva Cohorte</span>
                  </button>
                </div>

                {currentCohorts.length === 0 ? (
                  <div className="p-4 text-center border border-dashed border-[var(--border)] rounded-xl text-slate-400 text-xs">
                    <Users className="w-6 h-6 mx-auto mb-2 opacity-50" />
                    <p>No hay cohortes creadas para esta asignatura.</p>
                    <button
                      type="button"
                      onClick={() => setShowCreateCohort(true)}
                      className="mt-3 px-3 py-1.5 bg-blue-600 text-white rounded-lg text-xs font-medium shadow-xs"
                    >
                      Crear primera cohorte
                    </button>
                  </div>
                ) : (
                  currentCohorts.map((grp) => {
                    const isSelected = activeCohort?.id === grp.id;
                    return (
                      <div
                        key={grp.id}
                        onClick={() => setSelectedGroupId(grp.id)}
                        className={`p-3 rounded-xl border cursor-pointer transition-all ${
                          isSelected
                            ? 'bg-blue-50 dark:bg-blue-950/70 border-blue-400 dark:border-blue-700 shadow-xs'
                            : 'bg-white dark:bg-slate-900 border-[var(--border)] hover:border-slate-300'
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-xs text-slate-800 dark:text-slate-100">
                            {grp.name}
                          </span>
                          {grp.code && (
                            <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 font-bold">
                              {grp.code}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-2">
                          <span>{grp.memberCount ?? 0} estudiantes</span>
                          <span>•</span>
                          <span>
                            {grp.startDate
                              ? new Date(grp.startDate).toLocaleDateString()
                              : 'Sin fecha'}
                          </span>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            )
          ) : (
            <p className="p-4 text-xs text-slate-400">No hay asignaturas disponibles.</p>
          )
        }
        leftFooter={
          <a
            href="/"
            className="flex items-center justify-center gap-2 w-full py-2 px-3 rounded-lg border border-[var(--border)] bg-white dark:bg-slate-800 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-700 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Volver al Aula Campus</span>
          </a>
        }
        // -------------------------------------------------------------
        // LIENZO CENTRAL: Foco en Editor o Scheduler Drip
        // -------------------------------------------------------------
        centerHeader={
          <div className="flex items-center gap-2">
            <span>{currentSubject?.name}</span>
            <span>/</span>
            <span className="font-bold text-slate-900 dark:text-white">
              {activeTab === 'tools'
                ? 'Centro de Herramientas de Aula'
                : activeTab === 'analytics'
                  ? 'Analítica de Progreso'
                  : activeTab === 'announcements'
                    ? 'Comunicados y Avisos'
                    : activeTab === 'cohorts'
                      ? `Planificador de Cohorte: ${activeCohort?.name ?? 'Sin cohorte'}`
                      : activeLesson
                        ? activeLesson.title
                        : 'Visión General del Currículo'}
            </span>
          </div>
        }
        centerActions={
          <div className="flex items-center gap-1">
            <RefreshButton />
            <RoleHelpButton
              role={user.role}
              context={activeTab === 'tools' ? 'tools' : 'instructor'}
            />
          </div>
        }
        // -------------------------------------------------------------
        // ASIDE DERECHO: Recursos de Apoyo y Herramientas
        // -------------------------------------------------------------
        rightTitle="Recursos de Apoyo"
        rightIcon={<Layers className="w-4 h-4 text-amber-500" />}
        rightContent={
          <SupportResourcesPanel
            resources={currentResources}
            currentLessonId={selectedLessonId}
            canManage={true}
            onAddResource={() => {
              setResourceTargetLessonId(selectedLessonId);
              setShowAddResource(true);
            }}
            onDeleteResource={handleDeleteResource}
          />
        }
      >
        {/* Contenido del Lienzo Central */}
        {activeTab === 'tools' ? (
          <ToolsHub
            role={user.role}
            snapshot={snapshot}
            initialSubjectId={currentSubject?.id}
            initialCohortId={activeCohort?.id ?? 'all'}
          />
        ) : activeTab === 'analytics' ? (
          <CourseAnalyticsPanel
            subjects={snapshot.subjects}
            groups={snapshot.groups}
            initialSubjectId={currentSubject?.id}
            initialCohortId={activeCohort?.id ?? 'all'}
          />
        ) : activeTab === 'announcements' ? (
          <AnnouncementManager
            role={user.role}
            subjects={snapshot.subjects}
            groups={snapshot.groups}
            initialSubjectId={currentSubject?.id}
          />
        ) : activeTab === 'cohorts' ? (
          activeCohort ? (
            <CohortScheduler
              key={activeCohort.id}
              cohort={activeCohort}
              lessons={currentLessons}
              releases={snapshot.groupLessonReleases ?? []}
              onReleasesUpdated={refreshSnapshot}
            />
          ) : (
            <div className="flex flex-col items-center justify-center py-16 text-center">
              <Users className="w-12 h-12 text-slate-300 dark:text-slate-600 mb-3" />
              <h3 className="font-semibold text-base text-slate-700 dark:text-slate-200">
                Selecciona o crea una cohorte
              </h3>
              <p className="text-xs text-slate-500 max-w-sm mt-1">
                Las cohortes te permiten programar fechas de liberación paulatina de clases para un
                grupo específico de alumnos.
              </p>
              <button
                type="button"
                onClick={() => setShowCreateCohort(true)}
                className="mt-4 px-4 py-2 rounded-xl bg-blue-600 text-white text-xs font-semibold shadow-xs"
              >
                Crear Cohorte
              </button>
            </div>
          )
        ) : activeLesson ? (
          /* Vista de la clase seleccionada */
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex items-start justify-between gap-4 p-6 rounded-2xl bg-white dark:bg-slate-900 border border-[var(--border)] shadow-xs">
              <div>
                <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">
                  Clase Beamer / Lectura
                </span>
                <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100 mt-1">
                  {activeLesson.title}
                </h1>
                {activeLesson.subtitle && (
                  <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
                    {activeLesson.subtitle}
                  </p>
                )}
              </div>

              <div className="flex items-center gap-2">
                <a
                  href={`/?class=${activeLesson.id}`}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-semibold text-xs shadow-xs"
                >
                  <Eye className="w-4 h-4" />
                  <span>Previsualizar Clase</span>
                </a>
              </div>
            </div>

            {/* Tarjetas de estadísticas de la clase */}
            <div className="grid grid-cols-3 gap-4">
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-[var(--border)] text-center">
                <span className="text-[11px] text-slate-500">Diapositivas / Frames</span>
                <strong className="block text-xl font-bold text-slate-800 dark:text-slate-100 mt-1">
                  {typeof activeLesson.frames === 'number'
                    ? activeLesson.frames
                    : (activeLesson.frames?.length ?? 0)}
                </strong>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-[var(--border)] text-center">
                <span className="text-[11px] text-slate-500">Recursos de Apoyo</span>
                <strong className="block text-xl font-bold text-slate-800 dark:text-slate-100 mt-1">
                  {currentResources.filter((r) => r.lessonId === activeLesson.id).length}
                </strong>
              </div>
              <div className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-[var(--border)] text-center">
                <span className="text-[11px] text-slate-500">Estado Base</span>
                <strong className="block text-base font-semibold text-emerald-600 mt-1">
                  {activeLesson.status === 'published' ? 'Publicada' : 'Borrador'}
                </strong>
              </div>
            </div>
          </div>
        ) : (
          /* Resumen general de la asignatura */
          <div className="mx-auto max-w-4xl space-y-6">
            <SpotlightCard className="p-7 sm:p-8">
              <span className="text-xs font-semibold uppercase tracking-wider text-primary">
                Diseño Curricular Maestro
              </span>
              <h1 className="mt-1 text-2xl font-bold text-foreground md:text-3xl">
                {currentSubject?.name}
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                {currentSubject?.description || 'Sin descripción curricular registrada.'}
              </p>
            </SpotlightCard>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <StatWidget
                title="Unidades / Temas"
                value={currentSubject?.topics.length ?? 0}
                icon={BookOpen}
                description="Estructura temática activa"
              />
              <StatWidget
                title="Clases Diseñadas"
                value={currentLessons.length}
                icon={FileText}
                description={`${publishedLessonsCount} publicadas`}
              />
              <StatWidget
                title="Recursos de Apoyo"
                value={currentResources.length}
                icon={Layers}
                description={`${currentCohorts.length} cohortes vinculadas`}
              />
            </div>

            <ProgressTrackerCard
              title="Estado de publicación curricular"
              subtitle="Proporción de clases publicadas respecto al total diseñado en esta asignatura"
              progressPercentage={publishedPct}
              completedCount={publishedLessonsCount}
              totalCount={currentLessons.length}
              completedLabel="publicadas"
              pendingLabel="en borrador o revisión"
            />
          </div>
        )}
      </ThreeColumnLayout>

      {/* Modal para añadir recursos */}
      {showAddResource && currentSubject && (
        <AddResourceModal
          subjectId={currentSubject.id}
          lessons={currentLessons}
          initialLessonId={resourceTargetLessonId}
          onClose={() => setShowAddResource(false)}
          onSuccess={refreshSnapshot}
        />
      )}

      {/* Modal para crear cohorte */}
      {showCreateCohort && currentSubject && (
        <CreateCohortModal
          subjectId={currentSubject.id}
          subjectCode={currentSubject.code}
          onClose={() => setShowCreateCohort(false)}
          onSuccess={(newId) => {
            setSelectedGroupId(newId);
            setActiveTab('cohorts');
            refreshSnapshot();
          }}
        />
      )}
    </>
  );
}
