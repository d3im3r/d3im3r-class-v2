'use client';

import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ShieldCheck, Wrench } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { SpotlightCard } from '@/components/ui/spotlight-card';
import { Skeleton } from '@/components/ui/skeleton';
import type { Role } from '@/features/auth/types';
import { getToolsForRole, type ToolId } from '../constants/tools-registry';
import type { ClassroomSnapshot } from '../lib/classroom-tools';
import { RouletteTool } from './roulette-tool';
import { GroupGeneratorTool } from './group-generator-tool';

export interface ToolsHubProps {
  role: Role;
  snapshot?: ClassroomSnapshot | null;
  initialSubjectId?: string;
  initialCohortId?: string | null;
  onOpenCodeLab?: (language: 'python' | 'javascript') => void;
}

export function ToolsHub({
  role,
  snapshot: externalSnapshot,
  initialSubjectId,
  initialCohortId,
  onOpenCodeLab,
}: ToolsHubProps) {
  const [selectedTool, setSelectedTool] = useState<ToolId | null>(null);
  const [snapshot, setSnapshot] = useState<ClassroomSnapshot | null>(externalSnapshot ?? null);
  const [loadingSnapshot, setLoadingSnapshot] = useState(false);

  const availableTools = getToolsForRole(role);

  useEffect(() => {
    if (externalSnapshot) {
      setSnapshot(externalSnapshot);
      return;
    }
    if (role !== 'admin' && role !== 'teacher') return;

    let cancelled = false;
    setLoadingSnapshot(true);
    fetch('/api/admin', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data) {
          setSnapshot(data as ClassroomSnapshot);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoadingSnapshot(false);
      });

    return () => {
      cancelled = true;
    };
  }, [externalSnapshot, role]);

  const handleSelectTool = (toolId: ToolId) => {
    if (toolId === 'python-lab' && onOpenCodeLab) {
      onOpenCodeLab('python');
      return;
    }
    if (toolId === 'web-lab' && onOpenCodeLab) {
      onOpenCodeLab('javascript');
      return;
    }
    setSelectedTool(toolId);
  };

  if (selectedTool === 'roulette' || selectedTool === 'group-generator') {
    const toolMeta = availableTools.find((t) => t.id === selectedTool);
    return (
      <div className="mx-auto max-w-6xl space-y-5 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-4 py-3 shadow-xs">
          <div className="flex items-center gap-3">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setSelectedTool(null)}
              className="rounded-xl"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Centro de herramientas
            </Button>
            <div>
              <h2 className="text-sm font-bold text-foreground sm:text-base">{toolMeta?.title}</h2>
              <p className="text-xs text-muted-foreground">{toolMeta?.category}</p>
            </div>
          </div>
          <Badge variant="outline" className="text-[11px]">
            100% interactivo en el navegador
          </Badge>
        </div>

        {loadingSnapshot && !snapshot ? (
          <div className="space-y-4">
            <Skeleton className="h-24 w-full rounded-2xl" />
            <Skeleton className="h-80 w-full rounded-2xl" />
          </div>
        ) : selectedTool === 'roulette' ? (
          <RouletteTool
            snapshot={snapshot}
            initialSubjectId={initialSubjectId}
            initialCohortId={initialCohortId}
          />
        ) : (
          <GroupGeneratorTool
            snapshot={snapshot}
            initialSubjectId={initialSubjectId}
            initialCohortId={initialCohortId}
          />
        )}
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      {/* Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl border border-primary/25 bg-primary/5 p-6 shadow-xs sm:p-7">
        <Wrench
          aria-hidden="true"
          className="pointer-events-none absolute -right-4 -bottom-6 h-36 w-36 text-primary/10"
        />
        <div className="relative z-10 flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="max-w-2xl space-y-2">
            <div className="flex items-center gap-2.5">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                <Wrench className="h-5 w-5" />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                  Centro de <span className="text-primary">Herramientas</span>
                </h1>
                <Badge variant="outline" className="border-primary/25 bg-primary/10 text-primary">
                  Aula Hub
                </Badge>
              </div>
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
              Utilidades pedagógicas listas para clase en vivo: dinamiza participaciones con la
              ruleta, arma equipos equilibrados con exportación a Excel o abre laboratorios de
              código.
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2 rounded-xl border border-border bg-card px-3.5 py-2 text-xs text-muted-foreground">
            <ShieldCheck className="h-4 w-4 text-primary" />
            <span className="font-semibold text-foreground">
              {availableTools.length} herramientas activas
            </span>
          </div>
        </div>
      </div>

      {/* Grid de herramientas */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-2">
        {availableTools.map((tool) => {
          const Icon = tool.icon;
          const isCodeLabWithoutHandler =
            (tool.id === 'python-lab' || tool.id === 'web-lab') && !onOpenCodeLab;

          return (
            <SpotlightCard
              key={tool.id}
              onClick={() => {
                if (!isCodeLabWithoutHandler) handleSelectTool(tool.id);
              }}
              className={`flex flex-col justify-between ${
                isCodeLabWithoutHandler ? 'opacity-80' : 'cursor-pointer'
              }`}
            >
              <div className="space-y-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className={tool.badgeClass}>
                      {tool.category}
                    </Badge>
                    {tool.isAutonomous && (
                      <Badge variant="outline" className="font-mono text-[10px]">
                        Autónoma
                      </Badge>
                    )}
                  </div>
                  <span className="font-mono text-[11px] text-muted-foreground">
                    {tool.version}
                  </span>
                </div>

                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <h3 className="text-base font-bold text-foreground transition-colors group-hover:text-primary">
                      {tool.title}
                    </h3>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {tool.description}
                    </p>
                  </div>
                </div>

                <ul className="space-y-1 border-t border-border pt-3 text-xs text-muted-foreground">
                  {tool.features.slice(0, 3).map((feat) => (
                    <li key={feat} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-primary" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-5">
                {isCodeLabWithoutHandler ? (
                  <Button asChild variant="outline" size="sm" className="w-full justify-between">
                    <a href="/">
                      <span>Abrir desde Aula Campus</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </a>
                  </Button>
                ) : (
                  <Button
                    type="button"
                    size="sm"
                    className="w-full justify-between rounded-xl"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleSelectTool(tool.id);
                    }}
                  >
                    <span>Ingresar a {tool.shortTitle}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Button>
                )}
              </div>
            </SpotlightCard>
          );
        })}
      </div>
    </div>
  );
}
