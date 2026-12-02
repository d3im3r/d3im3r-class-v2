'use client';

import React from 'react';
import {
  BookOpen,
  FolderOpen,
  FileText,
  Plus,
  ChevronRight,
  Eye,
  Lock,
  Layers,
  ArrowUp,
  ArrowDown,
} from 'lucide-react';
import type { Subject, Lesson } from '@/features/catalog/model/types';

export interface CurriculumTreeProps {
  subject: Subject;
  lessons: Lesson[];
  selectedLessonId: string | null;
  onSelectLesson: (id: string) => void;
  onAddLesson: (topicId: string) => void;
  onMoveLesson?: (lessonId: string, direction: 'up' | 'down') => void;
}

export function CurriculumTree({
  subject,
  lessons,
  selectedLessonId,
  onSelectLesson,
  onAddLesson,
  onMoveLesson,
}: CurriculumTreeProps) {
  // Agrupar lecciones por topicId
  const lessonsByTopic = new Map<string, Lesson[]>();
  for (const l of lessons) {
    const list = lessonsByTopic.get(l.topicId) ?? [];
    list.push(l);
    lessonsByTopic.set(l.topicId, list);
  }

  return (
    <div className="flex flex-col gap-4 text-xs">
      {subject.topics.map((topic, topicIdx) => {
        const topicLessons = lessonsByTopic.get(topic.id) ?? [];
        topicLessons.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

        return (
          <div
            key={topic.id}
            className="rounded-xl border border-[var(--border)] bg-slate-50/50 dark:bg-slate-900/40 overflow-hidden"
          >
            {/* Cabecera del Módulo / Tema */}
            <div className="flex items-center justify-between px-3 py-2.5 bg-slate-100/70 dark:bg-slate-800/60 border-b border-[var(--border)]">
              <div className="flex items-center gap-2 truncate">
                <span className="w-5 h-5 rounded-md bg-blue-100 dark:bg-blue-950 text-blue-800 dark:text-blue-300 flex items-center justify-center font-bold text-[10px]">
                  {topicIdx + 1}
                </span>
                <span className="font-semibold text-slate-800 dark:text-slate-200 truncate">
                  {topic.name}
                </span>
                <span className="text-[10px] text-slate-400">({topicLessons.length})</span>
              </div>

              <button
                type="button"
                onClick={() => onAddLesson(topic.id)}
                className="flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-medium text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-950/60 transition-colors"
                title="Añadir clase a este módulo"
              >
                <Plus className="w-3 h-3" />
                <span>Clase</span>
              </button>
            </div>

            {/* Lista de Actividades (Clases/Docs) */}
            <div className="p-1.5 space-y-1">
              {topicLessons.length === 0 ? (
                <p className="text-[11px] text-slate-400 dark:text-slate-500 py-3 text-center italic">
                  Módulo vacío. Añade una clase.
                </p>
              ) : (
                topicLessons.map((l, lIdx) => {
                  const isSelected = selectedLessonId === l.id;
                  const isDraft = l.status === 'draft';

                  return (
                    <div
                      key={l.id}
                      onClick={() => onSelectLesson(l.id)}
                      className={`group flex items-center justify-between p-2 rounded-lg cursor-pointer transition-all ${
                        isSelected
                          ? 'bg-blue-50 dark:bg-blue-950/80 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-100 shadow-2xs'
                          : 'hover:bg-white dark:hover:bg-slate-800 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      <div className="flex items-center gap-2 truncate min-w-0">
                        <FileText
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isSelected ? 'text-blue-600 dark:text-blue-400' : 'text-slate-400'
                          }`}
                        />
                        <span className="truncate font-medium">{l.title}</span>
                        {isDraft && (
                          <span className="text-[9px] px-1 py-0.2 rounded bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800 shrink-0">
                            Borrador
                          </span>
                        )}
                      </div>

                      {/* Botones de mover */}
                      {onMoveLesson && (
                        <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                          {lIdx > 0 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onMoveLesson(l.id, 'up');
                              }}
                              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500"
                              title="Subir"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                          )}
                          {lIdx < topicLessons.length - 1 && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onMoveLesson(l.id, 'down');
                              }}
                              className="p-1 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-500"
                              title="Bajar"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
