import type { Subject, SubjectGroup } from '@/features/catalog/model/types';

export interface ClassroomStudent {
  id: string;
  name: string;
  username: string;
}

export interface ClassroomSnapshot {
  subjects: Subject[];
  groups?: SubjectGroup[];
  groupMembers?: { groupId: string; userId: string; subjectId: string }[];
  enrollments?: { userId: string; subjectId: string }[];
  bans?: { userId: string; subjectId: string }[];
  users?: { id: string; name: string; username: string; role: string }[];
}

export interface WorkGroup {
  id: string;
  name: string;
  members: ClassroomStudent[];
}

export interface RouletteHistoryEntry {
  id: string;
  turn: number;
  student: ClassroomStudent;
  score: number | null;
  note: string;
  selectedAt: string;
}

/**
 * Resuelve la lista de estudiantes activos para una asignatura (y opcionalmente
 * una cohorte específica), excluyendo docentes/admins y alumnos baneados en la asignatura.
 */
export function resolveClassroomStudents(
  snapshot: ClassroomSnapshot | null | undefined,
  subjectId: string,
  cohortId?: string | null
): ClassroomStudent[] {
  if (!snapshot || !subjectId) return [];

  const users = snapshot.users ?? [];
  const userById = new Map(users.map((u) => [u.id, u]));
  const bannedIds = new Set(
    (snapshot.bans ?? []).filter((b) => b.subjectId === subjectId).map((b) => b.userId)
  );

  const candidateIds = new Set<string>();

  if (cohortId && cohortId !== 'all') {
    for (const gm of snapshot.groupMembers ?? []) {
      if (gm.groupId === cohortId && gm.subjectId === subjectId) {
        candidateIds.add(gm.userId);
      }
    }
  } else {
    for (const en of snapshot.enrollments ?? []) {
      if (en.subjectId === subjectId) {
        candidateIds.add(en.userId);
      }
    }
    for (const gm of snapshot.groupMembers ?? []) {
      if (gm.subjectId === subjectId) {
        candidateIds.add(gm.userId);
      }
    }
  }

  const students: ClassroomStudent[] = [];
  for (const id of candidateIds) {
    if (bannedIds.has(id)) continue;
    const u = userById.get(id);
    if (!u || u.role !== 'student') continue;
    students.push({ id: u.id, name: u.name, username: u.username });
  }

  return students.sort((a, b) => a.name.localeCompare(b.name, 'es'));
}

/**
 * Parsea una lista manual de nombres (uno por línea) en objetos ClassroomStudent.
 */
export function parseManualStudents(rawText: string): ClassroomStudent[] {
  const seen = new Set<string>();
  const result: ClassroomStudent[] = [];
  const lines = rawText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  for (let i = 0; i < lines.length; i++) {
    const name = lines[i];
    const norm = name.toLowerCase();
    if (seen.has(norm)) continue;
    seen.add(norm);
    result.push({
      id: `manual-${i + 1}-${norm.replace(/[^a-z0-9]+/g, '-')}`,
      name,
      username: `manual-${i + 1}`,
    });
  }
  return result;
}

/**
 * Mezcla un arreglo con Fisher-Yates (sin mutar el original).
 */
export function shuffleItems<T>(items: readonly T[], rng: () => number = Math.random): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Genera equipos balanceados a partir de una lista de estudiantes.
 * Soporta modo por cantidad de equipos (`byCount`) o por tamaño objetivo (`bySize`).
 */
export function generateBalancedGroups(
  students: readonly ClassroomStudent[],
  options: {
    mode: 'byCount' | 'bySize';
    value: number;
    rng?: () => number;
  }
): WorkGroup[] {
  if (students.length === 0) return [];
  const safeValue = Math.max(1, Math.floor(options.value || 1));
  const groupCount =
    options.mode === 'byCount'
      ? Math.min(students.length, safeValue)
      : Math.max(1, Math.ceil(students.length / safeValue));

  const shuffled = shuffleItems(students, options.rng);
  const groups: WorkGroup[] = Array.from({ length: groupCount }, (_, idx) => ({
    id: `team-${idx + 1}`,
    name: `Equipo ${idx + 1}`,
    members: [],
  }));

  shuffled.forEach((student, idx) => {
    groups[idx % groupCount].members.push(student);
  });

  return groups;
}

/**
 * Mueve de manera inmutable un estudiante desde un equipo origen a un equipo destino.
 */
export function moveStudentBetweenGroups(
  groups: readonly WorkGroup[],
  studentId: string,
  fromGroupId: string,
  toGroupId: string
): WorkGroup[] {
  if (fromGroupId === toGroupId) return [...groups];

  const source = groups.find((g) => g.id === fromGroupId);
  const targetExists = groups.some((g) => g.id === toGroupId);
  if (!source || !targetExists) return [...groups];

  const student = source.members.find((m) => m.id === studentId);
  if (!student) return [...groups];

  return groups.map((group) => {
    if (group.id === fromGroupId) {
      return {
        ...group,
        members: group.members.filter((m) => m.id !== studentId),
      };
    }
    if (group.id === toGroupId) {
      return {
        ...group,
        members: [...group.members, student],
      };
    }
    return group;
  });
}

/**
 * Síntesis ligera de tick retro usando Web Audio API (degradación silenciosa).
 */
export function playRetroTickSound(muted = false): void {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(640, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(220, ctx.currentTime + 0.045);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.05);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.055);
    osc.onended = () => {
      void ctx.close().catch(() => {});
    };
  } catch {
    // Ignorar bloqueos de autoplay
  }
}

/**
 * Síntesis ligera de fanfarria al seleccionar ganador.
 */
export function playWinnerFanfareSound(muted = false): void {
  if (muted || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const start = ctx.currentTime + i * 0.085;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.linearRampToValueAtTime(0.11, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, start + 0.22);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.24);
      if (i === notes.length - 1) {
        osc.onended = () => {
          void ctx.close().catch(() => {});
        };
      }
    });
  } catch {
    // Ignorar bloqueos de autoplay
  }
}
