'use client';

import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Award, BarChart3, BookOpen, Download, Search, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import { StatWidget } from '@/components/ui/stat-widget';
import { ProgressTrackerCard } from '@/components/ui/progress-tracker-card';
import type { Subject, SubjectGroup } from '@/features/catalog/model/types';
import type { CourseAnalyticsReport, StudentProgressTier } from '../server/analytics';

const TIER_META: Record<StudentProgressTier, { label: string; className: string }> = {
  destacado: {
    label: 'Destacado',
    className: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
  },
  'en-progreso': {
    label: 'En progreso',
    className: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
  },
  'en-riesgo': {
    label: 'En riesgo',
    className: 'border-destructive/30 bg-destructive/10 text-destructive',
  },
};

export interface CourseAnalyticsPanelProps {
  subjects: Subject[];
  groups?: SubjectGroup[];
  initialSubjectId?: string;
  initialCohortId?: string | null;
}

export function CourseAnalyticsPanel({
  subjects,
  groups = [],
  initialSubjectId,
  initialCohortId,
}: CourseAnalyticsPanelProps) {
  const [subjectId, setSubjectId] = useState<string>(initialSubjectId || subjects[0]?.id || '');
  const [cohortId, setCohortId] = useState<string>(initialCohortId || 'all');
  const [report, setReport] = useState<CourseAnalyticsReport | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [tierFilter, setTierFilter] = useState<'all' | StudentProgressTier>('all');
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    if (initialSubjectId) setSubjectId(initialSubjectId);
  }, [initialSubjectId]);

  useEffect(() => {
    if (initialCohortId) setCohortId(initialCohortId);
  }, [initialCohortId]);

  const subjectCohorts = useMemo(
    () => groups.filter((g) => g.subjectId === subjectId),
    [groups, subjectId]
  );

  useEffect(() => {
    if (!subjectId) return;
    let cancelled = false;
    setLoading(true);
    setLoadError(null);
    const params = new URLSearchParams({ subjectId });
    if (cohortId && cohortId !== 'all') params.set('cohortId', cohortId);

    fetch(`/api/analytics?${params.toString()}`, { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.error || 'No se pudieron cargar las métricas de progreso.');
        }
        return (await res.json()) as CourseAnalyticsReport;
      })
      .then((data) => {
        if (!cancelled) setReport(data);
      })
      .catch((err) => {
        if (!cancelled) {
          const msg =
            err instanceof Error ? err.message : 'No se pudieron cargar las métricas de progreso.';
          setReport(null);
          setLoadError(msg);
          toast.error(msg);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [subjectId, cohortId]);

  const filteredStudents = useMemo(() => {
    if (!report) return [];
    const q = search.trim().toLowerCase();
    return report.students.filter((st) => {
      if (tierFilter !== 'all' && st.tier !== tierFilter) return false;
      if (q && !st.name.toLowerCase().includes(q) && !st.username.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [report, search, tierFilter]);

  const handleExportExcel = async () => {
    if (!report) return;
    setExporting(true);
    try {
      const ExcelJS = (await import('exceljs')).default;
      const wb = new ExcelJS.Workbook();
      wb.creator = 'Aula · d3im3r';

      const sheet = wb.addWorksheet('Progreso Estudiantes');
      sheet.columns = [
        { header: 'Estudiante', key: 'name', width: 32 },
        { header: 'Usuario', key: 'username', width: 24 },
        { header: 'Avance (%)', key: 'pct', width: 14 },
        { header: 'Bloques leídos', key: 'frames', width: 18 },
        { header: 'Clases completas', key: 'lessons', width: 18 },
        { header: 'Estado', key: 'tier', width: 16 },
      ];

      sheet.spliceRows(1, 0, [
        `AULA · ANALÍTICA DE PROGRESO (${report.subjectName}${report.cohortName ? ` · ${report.cohortName}` : ''})`,
      ]);
      sheet.mergeCells('A1:F1');
      const titleRow = sheet.getRow(1);
      titleRow.height = 28;
      titleRow.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
      titleRow.getCell(1).fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: 'FF14274C' },
      };

      const headerRow = sheet.getRow(2);
      headerRow.font = { bold: true, color: { argb: 'FF14274C' } };
      headerRow.eachCell((cell) => {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEAF0FB' } };
      });

      for (const st of report.students) {
        sheet.addRow({
          name: st.name,
          username: st.username,
          pct: `${st.completionPct}%`,
          frames: `${st.completedFrames} / ${st.totalFrames}`,
          lessons: `${st.completedLessons} / ${st.totalLessons}`,
          tier: TIER_META[st.tier].label,
        });
      }

      const buf = await wb.xlsx.writeBuffer();
      const blob = new Blob([buf], {
        type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `analitica-${new Date().toISOString().slice(0, 10)}.xlsx`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      toast.success('Reporte Excel de progreso descargado.');
    } catch {
      toast.error('No se pudo exportar el reporte de analítica.');
    } finally {
      setExporting(false);
    }
  };

  if (subjects.length === 0) {
    return (
      <div className="p-8 text-center text-sm text-muted-foreground">
        No hay asignaturas disponibles para mostrar métricas.
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      {/* Filtros de asignatura y cohorte */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="flex flex-wrap items-end gap-3">
            <div className="space-y-1">
              <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                Asignatura
              </Label>
              <select
                value={subjectId}
                onChange={(e) => {
                  setSubjectId(e.target.value);
                  setCohortId('all');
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

            {subjectCohorts.length > 0 && (
              <div className="space-y-1">
                <Label className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  Cohorte
                </Label>
                <select
                  value={cohortId}
                  onChange={(e) => setCohortId(e.target.value)}
                  className="h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground"
                >
                  <option value="all">Toda la asignatura</option>
                  {subjectCohorts.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name} ({c.memberCount ?? 0})
                    </option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={!report || report.students.length === 0 || exporting}
            onClick={handleExportExcel}
          >
            <Download className="h-3.5 w-3.5" />
            {exporting ? 'Exportando…' : 'Exportar reporte Excel'}
          </Button>
        </CardContent>
      </Card>

      {loading ? (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
            <Skeleton className="h-28 rounded-2xl" />
          </div>
          <Skeleton className="h-64 rounded-2xl" />
        </div>
      ) : loadError || !report ? (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex items-center gap-3 py-6 text-sm text-destructive">
            <AlertTriangle className="h-5 w-5 shrink-0" />
            <span>
              {loadError || 'No hay datos de analítica disponibles para esta asignatura.'}
            </span>
          </CardContent>
        </Card>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatWidget
              title="Estudiantes activos"
              value={report.summary.totalStudents}
              icon={Users}
              description={
                report.cohortName ? `Cohorte ${report.cohortName}` : 'Total matriculados'
              }
            />
            <StatWidget
              title="Avance promedio"
              value={`${report.summary.averageProgressPct}%`}
              icon={BarChart3}
              description={`${report.summary.totalLessons} clases publicadas`}
            />
            <StatWidget
              title="Destacados (≥ 80%)"
              value={report.summary.highPerformersCount}
              icon={Award}
              description="Alto nivel de lectura"
            />
            <StatWidget
              title="Alerta temprana (< 25%)"
              value={report.summary.atRiskCount}
              icon={AlertTriangle}
              description="Requieren seguimiento"
            />
          </div>

          {/* Barra de distribución y avance por clase */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <Card className="lg:col-span-7">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-sm">
                  <BookOpen className="h-4 w-4 text-primary" />
                  Avance promedio por clase
                </CardTitle>
                <CardDescription>
                  Porcentaje medio de bloques leídos en cada clase publicada.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-3">
                {report.lessons.length === 0 ? (
                  <p className="py-8 text-center text-xs text-muted-foreground">
                    No hay clases publicadas en esta asignatura.
                  </p>
                ) : (
                  report.lessons.map((lesson) => (
                    <div key={lesson.lessonId} className="space-y-1">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="truncate font-medium text-foreground">{lesson.title}</span>
                        <span className="shrink-0 font-mono text-[11px] text-muted-foreground">
                          {lesson.averageCompletionPct}% ({lesson.completedStudents}/
                          {report.summary.totalStudents} completaron)
                        </span>
                      </div>
                      <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-primary transition-[width] duration-500"
                          style={{ width: `${lesson.averageCompletionPct}%` }}
                        />
                      </div>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <div className="space-y-4 lg:col-span-5">
              <ProgressTrackerCard
                title="Avance consolidado del grupo"
                subtitle="Promedio ponderado sobre el total de bloques publicados"
                progressPercentage={report.summary.averageProgressPct}
                completedCount={report.summary.highPerformersCount}
                totalCount={report.summary.totalStudents}
                completedLabel="destacados (≥80%)"
                pendingLabel="en curso o rezago"
              />

              <Card>
                <CardHeader className="pb-3">
                  <CardTitle className="text-sm">Distribución por nivel de avance</CardTitle>
                </CardHeader>
                <CardContent className="space-y-3">
                  {report.summary.totalStudents === 0 ? (
                    <p className="text-xs text-muted-foreground">Sin estudiantes registrados.</p>
                  ) : (
                    <>
                      <div className="flex h-3.5 w-full overflow-hidden rounded-full bg-muted">
                        <div
                          className="bg-emerald-500 transition-all"
                          style={{
                            width: `${(report.summary.highPerformersCount / report.summary.totalStudents) * 100}%`,
                          }}
                          title="Destacados"
                        />
                        <div
                          className="bg-blue-500 transition-all"
                          style={{
                            width: `${(report.summary.inProgressCount / report.summary.totalStudents) * 100}%`,
                          }}
                          title="En progreso"
                        />
                        <div
                          className="bg-rose-500 transition-all"
                          style={{
                            width: `${(report.summary.atRiskCount / report.summary.totalStudents) * 100}%`,
                          }}
                          title="En riesgo"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center text-xs">
                        <div className="rounded-lg border border-border bg-muted/30 p-2">
                          <span className="block font-bold text-emerald-600 dark:text-emerald-400">
                            {report.summary.highPerformersCount}
                          </span>
                          <span className="text-[10px] text-muted-foreground">Destacados</span>
                        </div>
                        <div className="rounded-lg border border-border bg-muted/30 p-2">
                          <span className="block font-bold text-blue-600 dark:text-blue-400">
                            {report.summary.inProgressCount}
                          </span>
                          <span className="text-[10px] text-muted-foreground">En progreso</span>
                        </div>
                        <div className="rounded-lg border border-border bg-muted/30 p-2">
                          <span className="block font-bold text-rose-600 dark:text-rose-400">
                            {report.summary.atRiskCount}
                          </span>
                          <span className="text-[10px] text-muted-foreground">En riesgo</span>
                        </div>
                      </div>
                    </>
                  )}
                </CardContent>
              </Card>
            </div>
          </div>

          {/* Tabla detallada de estudiantes */}
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-sm">
                  Detalle por estudiante ({filteredStudents.length})
                </CardTitle>
                <CardDescription>
                  Filtra por estado para detectar rezagos tempranos.
                </CardDescription>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute top-1/2 left-2.5 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Buscar estudiante…"
                    className="h-8 w-48 pl-8 text-xs"
                  />
                </div>
                <select
                  value={tierFilter}
                  onChange={(e) => setTierFilter(e.target.value as 'all' | StudentProgressTier)}
                  className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground"
                >
                  <option value="all">Todos los estados</option>
                  <option value="destacado">Destacado</option>
                  <option value="en-progreso">En progreso</option>
                  <option value="en-riesgo">En riesgo</option>
                </select>
              </div>
            </CardHeader>
            <CardContent className="overflow-x-auto">
              {filteredStudents.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No hay estudiantes que coincidan con el filtro actual.
                </p>
              ) : (
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-border text-[11px] uppercase tracking-wider text-muted-foreground">
                      <th className="py-2 pr-3">Estudiante</th>
                      <th className="px-3 py-2">Bloques</th>
                      <th className="px-3 py-2">Clases completas</th>
                      <th className="px-3 py-2">Avance</th>
                      <th className="py-2 pl-3 text-right">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredStudents.map((st) => (
                      <tr key={st.userId} className="hover:bg-muted/30">
                        <td className="py-2.5 pr-3">
                          <div className="font-semibold text-foreground">{st.name}</div>
                          <div className="text-[11px] text-muted-foreground">{st.username}</div>
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          {st.completedFrames}/{st.totalFrames}
                        </td>
                        <td className="px-3 py-2.5 font-mono">
                          {st.completedLessons}/{st.totalLessons}
                        </td>
                        <td className="px-3 py-2.5">
                          <div className="flex items-center gap-2">
                            <div className="h-2 w-24 overflow-hidden rounded-full bg-muted">
                              <div
                                className="h-full rounded-full bg-primary"
                                style={{ width: `${st.completionPct}%` }}
                              />
                            </div>
                            <span className="font-mono font-semibold">{st.completionPct}%</span>
                          </div>
                        </td>
                        <td className="py-2.5 pl-3 text-right">
                          <Badge variant="outline" className={TIER_META[st.tier].className}>
                            {TIER_META[st.tier].label}
                          </Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
