'use client';

import React, { useState } from 'react';
import {
  FileText,
  ExternalLink,
  Download,
  FileArchive,
  FileCode,
  FolderOpen,
  Plus,
  Trash2,
  Layers,
  Globe,
  Paperclip,
} from 'lucide-react';
import type { SupportResource } from '@/features/catalog/model/types';

export interface SupportResourcesPanelProps {
  resources: SupportResource[];
  currentLessonId?: string | null;
  canManage?: boolean;
  onAddResource?: () => void;
  onDeleteResource?: (id: string) => void;
  className?: string;
}

export function SupportResourcesPanel({
  resources,
  currentLessonId,
  canManage = false,
  onAddResource,
  onDeleteResource,
  className = '',
}: SupportResourcesPanelProps) {
  const [filter, setFilter] = useState<'all' | 'lesson' | 'subject'>('all');
  const effectiveFilter = filter === 'lesson' && !currentLessonId ? 'all' : filter;

  const lessonResources = resources.filter(
    (r) => currentLessonId && r.lessonId === currentLessonId
  );
  const subjectResources = resources.filter((r) => !r.lessonId);

  const displayedResources =
    effectiveFilter === 'lesson'
      ? lessonResources
      : effectiveFilter === 'subject'
        ? subjectResources
        : resources;

  const formatFileSize = (bytes?: number) => {
    if (!bytes) return '';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const getResourceIcon = (resource: SupportResource) => {
    if (resource.type === 'link') {
      return <Globe className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />;
    }
    const mime = resource.mime || '';
    if (mime.includes('pdf')) {
      return <FileText className="w-4 h-4 text-rose-600 dark:text-rose-400" />;
    }
    if (mime.includes('zip') || mime.includes('archive')) {
      return <FileArchive className="w-4 h-4 text-amber-600 dark:text-amber-400" />;
    }
    if (mime.includes('javascript') || mime.includes('python') || mime.includes('json')) {
      return <FileCode className="w-4 h-4 text-blue-600 dark:text-blue-400" />;
    }
    return <Paperclip className="w-4 h-4 text-slate-500 dark:text-slate-400" />;
  };

  return (
    <div className={`flex flex-col gap-3 ${className}`}>
      {/* Barra superior con filtros y acción docente */}
      <div className="flex items-center justify-between gap-1 border-b border-[var(--border)] pb-2.5">
        <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-0.5 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`px-2 py-1 rounded-md transition-colors ${
              effectiveFilter === 'all'
                ? 'bg-white dark:bg-slate-700 shadow-xs font-semibold text-slate-800 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Todos ({resources.length})
          </button>
          {currentLessonId && (
            <button
              type="button"
              onClick={() => setFilter('lesson')}
              className={`px-2 py-1 rounded-md transition-colors ${
                effectiveFilter === 'lesson'
                  ? 'bg-white dark:bg-slate-700 shadow-xs font-semibold text-slate-800 dark:text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
              }`}
            >
              Esta sesión ({lessonResources.length})
            </button>
          )}
          <button
            type="button"
            onClick={() => setFilter('subject')}
            className={`px-2 py-1 rounded-md transition-colors ${
              effectiveFilter === 'subject'
                ? 'bg-white dark:bg-slate-700 shadow-xs font-semibold text-slate-800 dark:text-white'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
            }`}
          >
            Generales ({subjectResources.length})
          </button>
        </div>

        {canManage && onAddResource && (
          <button
            type="button"
            onClick={onAddResource}
            className="flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md bg-amber-500 hover:bg-amber-600 text-slate-950 transition-colors shadow-xs"
            title="Añadir recurso de apoyo"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Añadir</span>
          </button>
        )}
      </div>

      {/* Lista de recursos */}
      {displayedResources.length === 0 ? (
        <div className="text-center py-8 px-4 border border-dashed border-[var(--border)] rounded-xl text-slate-500 dark:text-slate-400 text-xs">
          <FolderOpen className="w-8 h-8 mx-auto mb-2 opacity-40" />
          <p className="font-medium">No hay recursos en esta sección</p>
          <p className="text-[11px] mt-1 text-slate-400 dark:text-slate-500">
            Los materiales y enlaces aparecerán aquí cuando estén disponibles.
          </p>
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {displayedResources.map((res) => {
            const isLessonSpecific = Boolean(res.lessonId);
            const targetUrl = res.type === 'link' ? res.url : `/api/support-resources/${res.id}`;

            return (
              <div
                key={res.id}
                className="group flex items-start gap-3 p-3 rounded-lg border border-[var(--border)] bg-white dark:bg-slate-900/60 hover:border-slate-300 dark:hover:border-slate-700 transition-all hover:shadow-xs"
              >
                <div className="mt-0.5 p-2 rounded-md bg-slate-50 dark:bg-slate-800 border border-slate-100 dark:border-slate-700/60 shrink-0">
                  {getResourceIcon(res)}
                </div>

                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="font-semibold text-xs text-slate-800 dark:text-slate-100 truncate block">
                      {res.title}
                    </span>
                    {isLessonSpecific ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200 dark:border-blue-800">
                        Clase
                      </span>
                    ) : (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                        General
                      </span>
                    )}
                  </div>

                  {res.description && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                      {res.description}
                    </p>
                  )}

                  <div className="flex items-center gap-3 mt-2 text-[10px] text-slate-400 dark:text-slate-500">
                    {res.type === 'file' && res.size && <span>{formatFileSize(res.size)}</span>}
                    <span>{res.type === 'link' ? 'Enlace externo' : 'Descargable'}</span>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0 self-center">
                  <a
                    href={targetUrl}
                    target={res.type === 'link' ? '_blank' : undefined}
                    rel={res.type === 'link' ? 'noopener noreferrer' : undefined}
                    download={res.type === 'file' ? true : undefined}
                    className="p-1.5 rounded-md text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
                    title={res.type === 'link' ? 'Abrir enlace externo' : 'Descargar archivo'}
                  >
                    {res.type === 'link' ? (
                      <ExternalLink className="w-4 h-4" />
                    ) : (
                      <Download className="w-4 h-4" />
                    )}
                  </a>

                  {canManage && onDeleteResource && (
                    <button
                      type="button"
                      onClick={() => onDeleteResource(res.id)}
                      className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors opacity-0 group-hover:opacity-100"
                      title="Eliminar recurso"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
