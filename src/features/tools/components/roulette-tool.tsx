'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Dices,
  Download,
  RotateCcw,
  Sparkles,
  Trash2,
  UserCheck,
  UserMinus,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { fireCelebration } from '@/lib/confetti';
import {
  parseManualStudents,
  playRetroTickSound,
  playWinnerFanfareSound,
  resolveClassroomStudents,
  type ClassroomSnapshot,
  type ClassroomStudent,
  type RouletteHistoryEntry,
} from '../lib/classroom-tools';
import { exportRouletteToExcel } from '../lib/classroom-exports';

const WHEEL_COLORS = [
  '#2563eb',
  '#10b981',
  '#f59e0b',
  '#8b5cf6',
  '#ef4444',
  '#06b6d4',
  '#ec4899',
  '#14b8a6',
  '#f97316',
  '#6366f1',
];

function polarToCartesian(cx: number, cy: number, r: number, angleDeg: number) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + r * Math.cos(rad),
    y: cy + r * Math.sin(rad),
  };
}

function describeSector(
  cx: number,
  cy: number,
  r: number,
  startAngle: number,
  endAngle: number
): string {
  const start = polarToCartesian(cx, cy, r, endAngle);
  const end = polarToCartesian(cx, cy, r, startAngle);
  const largeArc = endAngle - startAngle <= 180 ? '0' : '1';
  return `M ${cx} ${cy} L ${start.x} ${start.y} A ${r} ${r} 0 ${largeArc} 0 ${end.x} ${end.y} Z`;
}

function truncateLabel(name: string, maxLen: number): string {
  const trimmed = name.trim();
  if (trimmed.length <= maxLen) return trimmed;
  return `${trimmed.slice(0, Math.max(4, maxLen - 1))}…`;
}

export interface RouletteToolProps {
  snapshot: ClassroomSnapshot | null;
  initialSubjectId?: string;
  initialCohortId?: string | null;
}

export function RouletteTool({ snapshot, initialSubjectId, initialCohortId }: RouletteToolProps) {
  const subjects = snapshot?.subjects ?? [];
  const [sourceMode, setSourceMode] = useState<'course' | 'manual'>(
    subjects.length > 0 ? 'course' : 'manual'
  );
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    initialSubjectId || subjects[0]?.id || ''
  );
  const [selectedCohortId, setSelectedCohortId] = useState<string>(initialCohortId || 'all');
  const [manualText, setManualText] = useState(
    'Ana María López\nCarlos Eduardo Pérez\nLaura Sofía Gómez\nMateo Rodríguez\nValentina Castro\nSantiago Herrera'
  );

  // Participantes excluidos temporalmente (sin perder historial)
  const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());
  const [history, setHistory] = useState<RouletteHistoryEntry[]>([]);
  const [muted, setMuted] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);

  // Modal ganador
  const [winner, setWinner] = useState<ClassroomStudent | null>(null);
  const [winnerScore, setWinnerScore] = useState('');
  const [winnerNote, setWinnerNote] = useState('');
  const [keepAfterWin, setKeepAfterWin] = useState(false);
  const [exporting, setExporting] = useState(false);

  const animRef = useRef<number | null>(null);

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

  useEffect(() => {
    return () => {
      if (animRef.current !== null) cancelAnimationFrame(animRef.current);
    };
  }, []);

  const cohorts = useMemo(
    () => (snapshot?.groups ?? []).filter((g) => g.subjectId === selectedSubjectId),
    [snapshot?.groups, selectedSubjectId]
  );

  const allStudents = useMemo(() => {
    if (sourceMode === 'manual') {
      return parseManualStudents(manualText);
    }
    return resolveClassroomStudents(snapshot, selectedSubjectId, selectedCohortId);
  }, [sourceMode, manualText, snapshot, selectedSubjectId, selectedCohortId]);

  const activeStudents = useMemo(
    () => allStudents.filter((s) => !excludedIds.has(s.id)),
    [allStudents, excludedIds]
  );

  const currentSubjectName =
    sourceMode === 'manual'
      ? 'Lista Manual'
      : (subjects.find((s) => s.id === selectedSubjectId)?.name ?? 'Asignatura');
  const currentCohortName =
    sourceMode === 'course' && selectedCohortId !== 'all'
      ? cohorts.find((c) => c.id === selectedCohortId)?.name
      : undefined;

  const handleSpin = () => {
    if (spinning || activeStudents.length === 0) return;

    const count = activeStudents.length;
    const winnerIndex = Math.floor(Math.random() * count);
    const chosen = activeStudents[winnerIndex];
    const sliceAngle = 360 / count;
    const centerOfSlice = winnerIndex * sliceAngle + sliceAngle / 2;
    const jitter = (Math.random() - 0.5) * sliceAngle * 0.55;
    // El puntero está a las 12 en punto (0 deg); calculamos rotación final exacta
    const targetMod = (360 - ((centerOfSlice + jitter) % 360) + 360) % 360;
    const currentMod = ((rotation % 360) + 360) % 360;
    const deltaToTarget = (targetMod - currentMod + 360) % 360;
    const extraSpins = (5 + Math.floor(Math.random() * 3)) * 360;
    const startRotation = rotation;
    const finalRotation = startRotation + extraSpins + deltaToTarget;

    setSpinning(true);
    const durationMs = 4200;
    const startTime = performance.now();
    let lastSliceIdx = -1;

    const step = (now: number) => {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / durationMs);
      // Cubic ease-out para desaceleración natural
      const eased = 1 - Math.pow(1 - t, 3);
      const currentAngle = startRotation + (finalRotation - startRotation) * eased;
      setRotation(currentAngle);

      const normalized = (360 - (currentAngle % 360) + 360) % 360;
      const currentSlice = Math.floor(normalized / sliceAngle);
      if (currentSlice !== lastSliceIdx) {
        lastSliceIdx = currentSlice;
        playRetroTickSound(muted);
      }

      if (t < 1) {
        animRef.current = requestAnimationFrame(step);
      } else {
        setSpinning(false);
        setWinner(chosen);
        setWinnerScore('');
        setWinnerNote('');
        playWinnerFanfareSound(muted);
        fireCelebration();
      }
    };

    animRef.current = requestAnimationFrame(step);
  };

  const handleSaveWinner = () => {
    if (!winner) return;
    const parsedScore =
      winnerScore.trim() === ''
        ? null
        : Math.max(0, Math.min(5, Number(winnerScore.replace(',', '.'))));

    if (winnerScore.trim() !== '' && (parsedScore === null || Number.isNaN(parsedScore))) {
      toast.error('Ingresa una calificación válida entre 0.0 y 5.0.');
      return;
    }

    const entry: RouletteHistoryEntry = {
      id: `${Date.now()}-${winner.id}`,
      turn: history.length + 1,
      student: winner,
      score: parsedScore,
      note: winnerNote.trim(),
      selectedAt: new Date().toLocaleTimeString('es-CO', {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      }),
    };

    setHistory((prev) => [entry, ...prev]);

    if (!keepAfterWin) {
      setExcludedIds((prev) => new Set(prev).add(winner.id));
    }

    setWinner(null);
    toast.success(
      parsedScore !== null
        ? `Turno registrado para ${winner.name} (${parsedScore.toFixed(1)}).`
        : `Participación registrada para ${winner.name}.`
    );
  };

  const toggleExclude = (studentId: string) => {
    setExcludedIds((prev) => {
      const next = new Set(prev);
      if (next.has(studentId)) next.delete(studentId);
      else next.add(studentId);
      return next;
    });
  };

  const handleReincorporateAll = () => {
    setExcludedIds(new Set());
    toast.success('Todos los estudiantes fueron reincorporados a la ruleta.');
  };

  const handleExport = async () => {
    if (history.length === 0) {
      toast.info('Gira la ruleta al menos una vez antes de exportar.');
      return;
    }
    setExporting(true);
    try {
      await exportRouletteToExcel({
        subjectName: currentSubjectName,
        cohortName: currentCohortName,
        history: [...history].reverse(),
      });
      toast.success('Archivo Excel descargado.');
    } catch {
      toast.error('No se pudo exportar el archivo Excel.');
    } finally {
      setExporting(false);
    }
  };

  const sliceAngle = activeStudents.length > 0 ? 360 / activeStudents.length : 360;

  return (
    <div className="space-y-6">
      {/* Controles de fuente de estudiantes */}
      <Card>
        <CardContent className="flex flex-col gap-4 pt-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="flex flex-wrap items-end gap-3">
            <div className="flex rounded-lg border border-border bg-muted p-1">
              <button
                type="button"
                onClick={() => {
                  setSourceMode('course');
                  setExcludedIds(new Set());
                }}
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
                onClick={() => {
                  setSourceMode('manual');
                  setExcludedIds(new Set());
                }}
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
                      setExcludedIds(new Set());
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
                      Cohorte / Grupo
                    </Label>
                    <select
                      value={selectedCohortId}
                      onChange={(e) => {
                        setSelectedCohortId(e.target.value);
                        setExcludedIds(new Set());
                      }}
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
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => setMuted((m) => !m)}
              title={muted ? 'Activar sonido' : 'Silenciar efectos'}
            >
              {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              <span>{muted ? 'Silenciado' : 'Sonido'}</span>
            </Button>

            {excludedIds.size > 0 && (
              <Button type="button" variant="outline" size="sm" onClick={handleReincorporateAll}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reincorporar todos ({excludedIds.size})
              </Button>
            )}

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={history.length === 0 || exporting}
              onClick={handleExport}
            >
              <Download className="h-3.5 w-3.5" />
              {exporting ? 'Exportando…' : 'Exportar Excel'}
            </Button>
          </div>
        </CardContent>

        {sourceMode === 'manual' && (
          <CardContent className="border-t border-border pt-4">
            <Label htmlFor="roulette-manual-list" className="text-xs text-muted-foreground">
              Escribe o pega un nombre por línea ({allStudents.length} participantes detectados):
            </Label>
            <Textarea
              id="roulette-manual-list"
              rows={3}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              className="mt-1.5 font-mono text-xs"
              placeholder="Un estudiante por línea…"
            />
          </CardContent>
        )}
      </Card>

      {/* Zona principal: Ruleta + Panel de participantes e historial */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Ruleta SVG */}
        <Card className="xl:col-span-7">
          <CardContent className="flex flex-col items-center justify-center py-8">
            {activeStudents.length === 0 ? (
              <div className="flex flex-col items-center py-12 text-center">
                <Users className="mb-3 h-12 w-12 text-muted-foreground/40" />
                <p className="text-sm font-semibold text-foreground">
                  {allStudents.length === 0
                    ? 'No hay estudiantes en esta selección'
                    : 'Todos los participantes ya salieron'}
                </p>
                <p className="mt-1 max-w-xs text-xs text-muted-foreground">
                  {allStudents.length === 0
                    ? 'Selecciona otra asignatura/cohorte o cambia a Lista manual.'
                    : 'Reincorpora a los estudiantes sin perder el historial registrado.'}
                </p>
                {excludedIds.size > 0 && (
                  <Button onClick={handleReincorporateAll} size="sm" className="mt-4">
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reincorporar todos
                  </Button>
                )}
              </div>
            ) : (
              <>
                <div className="relative flex items-center justify-center">
                  {/* Puntero superior */}
                  <div
                    aria-hidden="true"
                    className="absolute -top-3 left-1/2 z-20 -translate-x-1/2 drop-shadow-md"
                  >
                    <svg width="28" height="28" viewBox="0 0 28 28">
                      <polygon
                        points="14,26 2,4 26,4"
                        fill="var(--primary)"
                        stroke="var(--background)"
                        strokeWidth="2.5"
                      />
                    </svg>
                  </div>

                  {/* Disco rotatorio */}
                  <div className="relative h-[310px] w-[310px] sm:h-[380px] sm:w-[380px]">
                    <svg
                      viewBox="0 0 400 400"
                      className="h-full w-full drop-shadow-xl"
                      style={{
                        transform: `rotate(${rotation}deg)`,
                      }}
                    >
                      {activeStudents.length === 1 ? (
                        <circle
                          cx="200"
                          cy="200"
                          r="192"
                          fill={WHEEL_COLORS[0]}
                          stroke="var(--background)"
                          strokeWidth="3"
                        />
                      ) : (
                        activeStudents.map((student, idx) => {
                          const start = idx * sliceAngle;
                          const end = start + sliceAngle;
                          const color = WHEEL_COLORS[idx % WHEEL_COLORS.length];
                          const mid = start + sliceAngle / 2;
                          const labelPos = polarToCartesian(200, 200, 126, mid);
                          const fontSize =
                            activeStudents.length > 24 ? 9 : activeStudents.length > 14 ? 11 : 13;

                          return (
                            <g key={student.id}>
                              <path
                                d={describeSector(200, 200, 192, start, end)}
                                fill={color}
                                stroke="var(--background)"
                                strokeWidth="2"
                              />
                              <text
                                x={labelPos.x}
                                y={labelPos.y}
                                fill="#ffffff"
                                fontSize={fontSize}
                                fontWeight="700"
                                textAnchor="middle"
                                dominantBaseline="middle"
                                transform={`rotate(${mid - 90}, ${labelPos.x}, ${labelPos.y})`}
                              >
                                {truncateLabel(student.name, activeStudents.length > 16 ? 12 : 16)}
                              </text>
                            </g>
                          );
                        })
                      )}

                      {activeStudents.length === 1 && (
                        <text
                          x="200"
                          y="145"
                          fill="#ffffff"
                          fontSize="16"
                          fontWeight="700"
                          textAnchor="middle"
                        >
                          {truncateLabel(activeStudents[0].name, 20)}
                        </text>
                      )}

                      {/* Centro decorativo */}
                      <circle
                        cx="200"
                        cy="200"
                        r="32"
                        fill="var(--card)"
                        stroke="var(--border)"
                        strokeWidth="4"
                      />
                      <circle cx="200" cy="200" r="10" fill="var(--primary)" />
                    </svg>
                  </div>
                </div>

                <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                  <Button
                    type="button"
                    onClick={handleSpin}
                    disabled={spinning}
                    className="h-11 rounded-xl px-7 text-sm font-bold shadow-md"
                  >
                    <Dices className={`h-4 w-4 ${spinning ? 'animate-spin' : ''}`} />
                    {spinning ? 'Girando ruleta…' : 'Girar ruleta'}
                  </Button>
                  <Badge variant="outline" className="px-3 py-1.5 text-xs">
                    {activeStudents.length} activos / {allStudents.length} total
                  </Badge>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Columna derecha: Historial + Participantes */}
        <div className="space-y-6 xl:col-span-5">
          {/* Historial de turnos */}
          <Card>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Sparkles className="h-4 w-4 text-primary" />
                Historial de participación ({history.length})
              </CardTitle>
              {history.length > 0 && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setHistory([])}
                  className="h-7 px-2 text-xs text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Limpiar
                </Button>
              )}
            </CardHeader>
            <CardContent className="max-h-60 space-y-2 overflow-y-auto">
              {history.length === 0 ? (
                <p className="py-6 text-center text-xs text-muted-foreground">
                  Aún no hay turnos registrados. Gira la ruleta para comenzar.
                </p>
              ) : (
                history.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-border bg-muted/35 px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="px-1.5 py-0 font-mono text-[10px]">
                          #{item.turn}
                        </Badge>
                        <span className="truncate font-semibold text-foreground">
                          {item.student.name}
                        </span>
                      </div>
                      {item.note && (
                        <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                          {item.note}
                        </p>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      {item.score !== null && (
                        <Badge className="font-mono text-[11px]">{item.score.toFixed(1)}</Badge>
                      )}
                      <span className="text-[10px] text-muted-foreground">{item.selectedAt}</span>
                    </div>
                  </div>
                ))
              )}
            </CardContent>
          </Card>

          {/* Participantes con exclusión / reincorporación no destructiva */}
          <Card>
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-sm">
                <Users className="h-4 w-4 text-primary" />
                Participantes ({activeStudents.length}/{allStudents.length})
              </CardTitle>
            </CardHeader>
            <CardContent className="max-h-60 space-y-1.5 overflow-y-auto">
              {allStudents.map((s) => {
                const isExcluded = excludedIds.has(s.id);
                return (
                  <div
                    key={s.id}
                    className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                      isExcluded
                        ? 'border-dashed border-border bg-muted/20 text-muted-foreground line-through opacity-75'
                        : 'border-border bg-background text-foreground'
                    }`}
                  >
                    <span className="truncate font-medium">{s.name}</span>
                    <button
                      type="button"
                      onClick={() => toggleExclude(s.id)}
                      className="inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold text-primary hover:bg-primary/10"
                      title={isExcluded ? 'Reincorporar a la ruleta' : 'Excluir temporalmente'}
                    >
                      {isExcluded ? (
                        <>
                          <UserCheck className="h-3 w-3" />
                          Reincorporar
                        </>
                      ) : (
                        <>
                          <UserMinus className="h-3 w-3" />
                          Retirar
                        </>
                      )}
                    </button>
                  </div>
                );
              })}
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Modal del ganador */}
      <Dialog open={Boolean(winner)} onOpenChange={(open) => !open && setWinner(null)}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-2xl border border-primary/30 bg-primary/15 text-primary">
              <Sparkles className="h-6 w-6" />
            </div>
            <DialogTitle className="text-center text-xl">¡Participante seleccionado!</DialogTitle>
            <DialogDescription className="text-center text-base font-bold text-foreground">
              {winner?.name}
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-3 py-2">
            <div className="space-y-1.5">
              <Label htmlFor="winner-score" className="text-xs">
                Calificación opcional (0.0 – 5.0)
              </Label>
              <Input
                id="winner-score"
                type="number"
                step="0.1"
                min="0"
                max="5"
                value={winnerScore}
                onChange={(e) => setWinnerScore(e.target.value)}
                placeholder="Ej. 4.5"
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="winner-note" className="text-xs">
                Observación rápida (opcional)
              </Label>
              <Input
                id="winner-note"
                value={winnerNote}
                onChange={(e) => setWinnerNote(e.target.value)}
                placeholder="Ej. Excelente explicación del ejemplo"
              />
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-border bg-muted/40 p-2.5 text-xs">
              <input
                type="checkbox"
                checked={keepAfterWin}
                onChange={(e) => setKeepAfterWin(e.target.checked)}
                className="h-4 w-4 rounded accent-primary"
              />
              <span>Mantener en la ruleta para próximas rondas</span>
            </label>
          </div>

          <DialogFooter className="gap-2">
            <Button type="button" variant="outline" onClick={() => setWinner(null)}>
              Descartar
            </Button>
            <Button type="button" onClick={handleSaveWinner}>
              Registrar turno
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
