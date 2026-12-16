'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  FileJson,
  GripVertical,
  Plus,
  Shuffle,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  generateBalancedGroups,
  moveStudentBetweenGroups,
  parseManualStudents,
  resolveClassroomStudents,
  type ClassroomSnapshot,
  type WorkGroup,
} from '../lib/classroom-tools';
import { exportGroupsToExcel } from '../lib/classroom-exports';

export interface GroupGeneratorToolProps {
  snapshot: ClassroomSnapshot | null;
  initialSubjectId?: string;
  initialCohortId?: string | null;
}

export function GroupGeneratorTool({
  snapshot,
  initialSubjectId,
  initialCohortId,
}: GroupGeneratorToolProps) {
  const subjects = snapshot?.subjects ?? [];
  const [sourceMode, setSourceMode] = useState<'course' | 'manual'>(
    subjects.length > 0 ? 'course' : 'manual'
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    initialSubjectId || subjects[0]?.id || ''
  );
  const [selectedCohortId, setSelectedCohortId] = useState<string>(initialCohortId || 'all');
  const [manualText, setManualText] = useState(
    'Ana María López\nCarlos Eduardo Pérez\nLaura Sofía Gómez\nMateo Rodríguez\nValentina Castro\nSantiago Herrera\nCamila Restrepo\nAndrés Felipe Ruiz'
  );

  const [splitMode, setSplitMode] = useState<'byCount' | 'bySize'>('byCount');
  const [splitValue, setSplitValue] = useState<number>(3);
  const [groups, setGroups] = useState<WorkGroup[]>([]);
  const [dragInfo, setDragInfo] = useState<{ studentId: string; fromGroupId: string } | null>(null);
  const [dragOverGroupId, setDragOverGroupId] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (initialSubjectId) {
      setSelectedSubjectId(initialSubjectId);
    } else if (!selectedSubjectId && subjects[0]?.id) {
      setSelectedSubjectId(subjects[0].id);
      setSourceMode('course');
    }
  }, [initialSubjectId, subjects, selectedSubjectId]);

  useEffect(() => {
    if (initialCohortId) {
      setSelectedCohortId(initialCohortId);
    }
  }, [initialCohortId]);

  const cohorts = useMemo(
    () => (snapshot?.groups ?? []).filter((g) => g.subjectId === selectedSubjectId),
    [snapshot?.groups, selectedSubjectId]
  );

  const students = useMemo(() => {
    if (sourceMode === 'manual') return parseManualStudents(manualText);
    return resolveClassroomStudents(snapshot, selectedSubjectId, selectedCohortId);
  }, [sourceMode, manualText, snapshot, selectedSubjectId, selectedCohortId]);

  const currentSubjectName =
    sourceMode === 'manual'
      ? 'Lista Manual'
      : (subjects.find((s) => s.id === selectedSubjectId)?.name ?? 'Asignatura');
  const currentCohortName =
    sourceMode === 'course' && selectedCohortId !== 'all'
      ? cohorts.find((c) => c.id === selectedCohortId)?.name
      : undefined;

  const handleGenerate = () => {
    if (students.length === 0) {
      toast.info('No hay estudiantes disponibles para conformar equipos.');
      return;
    }
    const safeVal = Math.max(1, splitValue || 1);
    if (safeVal !== splitValue) setSplitValue(safeVal);
    const next = generateBalancedGroups(students, { mode: splitMode, value: safeVal });
    setGroups(next);
    toast.success(`${next.length} equipos generados de forma balanceada.`);
  };

  const handleAddEmptyGroup = () => {
    setGroups((prev) => [
      ...prev,
      {
        id: `team-${Date.now()}`,
        name: `Equipo ${prev.length + 1}`,
        members: [],
      },
    ]);
  };

  const handleRenameGroup = (groupId: string, name: string) => {
    setGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, name } : g)));
  };

  const handleRemoveEmptyGroup = (groupId: string) => {
    const target = groups.find((g) => g.id === groupId);
    if (!target) return;
    if (target.members.length > 0) {
      toast.info('Mueve los integrantes a otro equipo antes de eliminarlo.');
      return;
    }
    setGroups((prev) => prev.filter((g) => g.id !== groupId));
  };

  const handleDropOnGroup = (targetGroupId: string) => {
    if (dragInfo && dragInfo.fromGroupId !== targetGroupId) {
      setGroups((prev) =>
        moveStudentBetweenGroups(prev, dragInfo.studentId, dragInfo.fromGroupId, targetGroupId)
      );
    }
    setDragInfo(null);
    setDragOverGroupId(null);
  };

  const handleExportJson = () => {
    if (groups.length === 0) return;
    const payload = {
      version: 1,
      subject: currentSubjectName,
      cohort: currentCohortName ?? null,
      createdAt: new Date().toISOString(),
      groups,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `equipos-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast.success('Proyecto de grupos guardado en JSON.');
  };

  const handleImportJson = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as { groups?: WorkGroup[] };
      if (!Array.isArray(parsed.groups)) throw new Error('Formato inválido');
      setGroups(parsed.groups);
      toast.success(`${parsed.groups.length} equipos importados desde JSON.`);
    } catch {
      toast.error('El archivo JSON no tiene un formato de equipos válido.');
    } finally {
      e.target.value = '';
    }
  };

  const handleExportExcel = async () => {
    if (groups.length === 0) return;
    setExporting(true);
    try {
      await exportGroupsToExcel({
        subjectName: currentSubjectName,
        cohortName: currentCohortName,
        groups,
      });
      toast.success('Libro Excel multihoja descargado.');
    } catch {
      toast.error('No se pudo generar el archivo Excel.');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Barra de configuración */}
      <Card>
        <CardContent className="space-y-4 pt-5">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
            <div className="flex flex-wrap items-end gap-3">
              <div className="flex rounded-lg border border-border bg-muted p-1">
                <button
                  type="button"
                  onClick={() => setSourceMode('course')}
                  disabled={subjects.length === 0}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    sourceMode === 'course'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground disabled:opacity-40'
                  }`}
                >
                  Mis asignaturas
                </button>
                <button
                  type="button"
                  onClick={() => setSourceMode('manual')}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                    sourceMode === 'manual'
                      ? 'bg-background text-foreground shadow-xs'
                      : 'text-muted-foreground hover:text-foreground'
                  }`}
                >
                  Lista manual
                </button>
              </div>

              {sourceMode === 'course' && (
                <>
                  <div className="space-y-1">
                    <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                      Asignatura
                    </Label>
                    <select
                      value={selectedSubjectId}
                      onChange={(e) => {
                        setSelectedSubjectId(e.target.value);
                        setSelectedCohortId('all');
                      }}
                      className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground"
                    >
                      {subjects.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.name} ({s.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  {cohorts.length > 0 && (
                    <div className="space-y-1">
                      <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                        Cohorte
                      </Label>
                      <select
                        value={selectedCohortId}
                        onChange={(e) => setSelectedCohortId(e.target.value)}
                        className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground"
                      >
                        <option value="all">Todos los matriculados</option>
                        {cohorts.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name} ({c.memberCount ?? 0})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              <div className="space-y-1">
                <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Criterio
                </Label>
                <select
                  value={splitMode}
                  onChange={(e) => setSplitMode(e.target.value as 'byCount' | 'bySize')}
                  className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground"
                >
                  <option value="byCount">Número de equipos</option>
                  <option value="bySize">Integrantes por equipo</option>
                </select>
              </div>

              <div className="w-24 space-y-1">
                <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  {splitMode === 'byCount' ? 'Equipos' : 'Tamaño'}
                </Label>
                <Input
                  type="number"
                  min={1}
                  max={Math.max(1, students.length || 20)}
                  value={splitValue || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setSplitValue(val === '' ? 0 : Math.max(0, Number(val)));
                  }}
                  onBlur={() => setSplitValue((prev) => Math.max(1, prev || 1))}
                  className="h-9 text-xs"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" onClick={handleGenerate}>
                <Shuffle className="h-3.5 w-3.5" />
                Generar equipos ({students.length})
              </Button>

              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportJson}
                className="hidden"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
              >
                <Upload className="h-3.5 w-3.5" />
                Cargar JSON
              </Button>

              {groups.length > 0 && (
                <>
                  <Button type="button" variant="outline" size="sm" onClick={handleExportJson}>
                    <FileJson className="h-3.5 w-3.5" />
                    JSON
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={exporting}
                    onClick={handleExportExcel}
                  >
                    <Download className="h-3.5 w-3.5" />
                    {exporting ? 'Exportando…' : 'Excel'}
                  </Button>
                </>
              )}
            </div>
          </div>

          {sourceMode === 'manual' && (
            <div className="border-t border-border pt-3">
              <Label htmlFor="groups-manual-list" className="text-xs text-muted-foreground">
                Escribe o pega un estudiante por línea ({students.length} detectados):
              </Label>
              <Textarea
                id="groups-manual-list"
                rows={3}
                value={manualText}
                onChange={(e) => setManualText(e.target.value)}
                className="mt-1.5 font-mono text-xs"
              />
            </div>
          )}
        </CardContent>
      </Card>

      {/* Tablero de equipos con Drag & Drop y traslado accesible */}
      {groups.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center justify-center py-14 text-center">
            <Users className="mb-3 h-12 w-12 text-muted-foreground/40" />
            <h3 className="text-sm font-bold text-foreground">Listo para armar equipos</h3>
            <p className="mt-1 max-w-md text-xs text-muted-foreground">
              Hay <strong>{students.length}</strong> estudiantes seleccionados. Pulsa{' '}
              <strong>Generar equipos</strong> para distribuirlos aleatoriamente y luego ajústalos
              arrastrando tarjetas entre columnas.
            </p>
            <Button type="button" size="sm" onClick={handleGenerate} className="mt-4">
              <Shuffle className="h-3.5 w-3.5" />
              Generar ahora
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs text-muted-foreground">
              Arrastra un estudiante a otro equipo o usa el selector rápido para reubicarlo.
            </p>
            <Button type="button" variant="outline" size="sm" onClick={handleAddEmptyGroup}>
              <Plus className="h-3.5 w-3.5" />
              Añadir equipo
            </Button>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {groups.map((group) => {
              const isDropTarget = dragOverGroupId === group.id;
              return (
                <Card
                  key={group.id}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverGroupId(group.id);
                  }}
                  onDragLeave={() => {
                    if (dragOverGroupId === group.id) setDragOverGroupId(null);
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    handleDropOnGroup(group.id);
                  }}
                  className={`gap-3 py-4 transition-all ${
                    isDropTarget ? 'border-primary ring-2 ring-primary/30' : ''
                  }`}
                >
                  <CardHeader className="flex flex-row items-center gap-2 space-y-0 px-4 pb-0">
                    <Input
                      value={group.name}
                      onChange={(e) => handleRenameGroup(group.id, e.target.value)}
                      aria-label="Nombre del equipo"
                      className="h-8 text-xs font-bold"
                    />
                    <Badge variant="outline" className="shrink-0 font-mono text-[11px]">
                      {group.members.length}
                    </Badge>
                    {group.members.length === 0 && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        onClick={() => handleRemoveEmptyGroup(group.id)}
                        className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                        title="Eliminar equipo vacío"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </CardHeader>

                  <CardContent className="min-h-[88px] space-y-2 px-4">
                    {group.members.length === 0 ? (
                      <div className="flex h-20 items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
                        Suelta estudiantes aquí
                      </div>
                    ) : (
                      group.members.map((member) => (
                        <div
                          key={member.id}
                          draggable
                          onDragStart={() =>
                            setDragInfo({ studentId: member.id, fromGroupId: group.id })
                          }
                          onDragEnd={() => {
                            setDragInfo(null);
                            setDragOverGroupId(null);
                          }}
                          className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/35 px-2.5 py-2 text-xs transition-colors hover:border-primary/40"
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <GripVertical className="h-3.5 w-3.5 shrink-0 cursor-grab text-muted-foreground" />
                            <span className="truncate font-medium text-foreground">
                              {member.name}
                            </span>
                          </div>
                          {groups.length > 1 && (
                            <select
                              aria-label={`Mover ${member.name} a otro equipo`}
                              value={group.id}
                              onChange={(e) =>
                                setGroups((prev) =>
                                  moveStudentBetweenGroups(
                                    prev,
                                    member.id,
                                    group.id,
                                    e.target.value
                                  )
                                )
                              }
                              className="h-6 max-w-[96px] rounded border border-border bg-background px-1 text-[10px] text-muted-foreground"
                            >
                              {groups.map((dest) => (
                                <option key={dest.id} value={dest.id}>
                                  {dest.name}
                                </option>
                              ))}
                            </select>
                          )}
                        </div>
                      ))
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
