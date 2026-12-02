import {
  query,
  queryOne,
  userAccessibleSubjectIds,
} from '@/features/administration/server/database';
import { AppError } from '@/features/auth/server/auth';
import type { Lesson } from '@/features/catalog/model/types';
import type { User } from '@/features/auth/types';

export type StudentProgressTier = 'destacado' | 'en-progreso' | 'en-riesgo';

export interface LessonAnalyticsItem {
  lessonId: string;
  title: string;
  totalFrames: number;
  averageCompletionPct: number;
  completedStudents: number;
  activeStudents: number;
}

export interface StudentAnalyticsItem {
  userId: string;
  name: string;
  username: string;
  completedFrames: number;
  totalFrames: number;
  completionPct: number;
  completedLessons: number;
  totalLessons: number;
  tier: StudentProgressTier;
}

export interface CourseAnalyticsReport {
  subjectId: string;
  subjectName: string;
  cohortId: string | null;
  cohortName: string | null;
  summary: {
    totalStudents: number;
    totalLessons: number;
    totalFrames: number;
    averageProgressPct: number;
    highPerformersCount: number;
    inProgressCount: number;
    atRiskCount: number;
  };
  lessons: LessonAnalyticsItem[];
  students: StudentAnalyticsItem[];
}

function parseJson<T>(raw: unknown): T | null {
  if (!raw) return null;
  if (typeof raw === 'string') {
    try {
      return JSON.parse(raw) as T;
    } catch {
      return null;
    }
  }
  return raw as T;
}

export function classifyProgressTier(pct: number): StudentProgressTier {
  if (pct >= 80) return 'destacado';
  if (pct >= 25) return 'en-progreso';
  return 'en-riesgo';
}

/**
 * Calcula analítica consolidada de progreso de lectura por asignatura y opcionalmente por cohorte.
 */
export async function getCourseAnalytics(
  actor: User,
  subjectId: string,
  cohortId?: string | null
): Promise<CourseAnalyticsReport> {
  if (actor.role !== 'admin' && actor.role !== 'teacher') {
    throw new AppError('No tienes permiso para consultar analíticas.', 403);
  }
  if (!subjectId) {
    throw new AppError('Debes indicar una asignatura.', 400);
  }

  const allowed = await userAccessibleSubjectIds(actor);
  if (allowed !== null && !allowed.has(subjectId)) {
    throw new AppError('No tienes acceso a la asignatura solicitada.', 403);
  }

  const subjectRow = await queryOne<{ id: string; data: unknown }>(
    'SELECT id, data FROM subjects WHERE id = $1',
    [subjectId]
  );
  if (!subjectRow) throw new AppError('Asignatura no encontrada.', 404);
  const subjectData = parseJson<{ name?: string }>(subjectRow.data);
  const subjectName = subjectData?.name ?? 'Asignatura';

  let cohortName: string | null = null;
  const effectiveCohortId = cohortId && cohortId !== 'all' ? cohortId : null;
  if (effectiveCohortId) {
    const grp = await queryOne<{ id: string; name: string; subject_id: string }>(
      'SELECT id, name, subject_id FROM subject_groups WHERE id = $1',
      [effectiveCohortId]
    );
    if (!grp || grp.subject_id !== subjectId) {
      throw new AppError('Cohorte no encontrada para esta asignatura.', 404);
    }
    cohortName = grp.name;
  }

  // 1. Lecciones publicadas de la asignatura
  const rawLessons = await query<{ id: string; status: string; data: unknown }>(
    `SELECT id, status, data FROM lessons WHERE subject_id = $1 AND status = 'published'`,
    [subjectId]
  );

  const lessons = rawLessons
    .map((r) => parseJson<Lesson>(r.data))
    .filter((l): l is Lesson => Boolean(l))
    .sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  // 2. Estudiantes activos en la asignatura (o en la cohorte seleccionada), excluyendo baneados
  const [bannedRows, studentRows] = await Promise.all([
    query<{ user_id: string }>('SELECT user_id FROM subject_bans WHERE subject_id = $1', [
      subjectId,
    ]),
    effectiveCohortId
      ? query<{ id: string; name: string; username: string }>(
          `SELECT DISTINCT u.id, u.name, u.username
           FROM group_members gm
           JOIN users u ON u.id = gm.user_id
           WHERE gm.group_id = $1 AND gm.subject_id = $2 AND u.role = 'student'
           ORDER BY u.name ASC`,
          [effectiveCohortId, subjectId]
        )
      : query<{ id: string; name: string; username: string }>(
          `SELECT DISTINCT u.id, u.name, u.username
           FROM users u
           WHERE u.role = 'student'
             AND (
               EXISTS (SELECT 1 FROM enrollments e WHERE e.user_id = u.id AND e.subject_id = $1)
               OR EXISTS (SELECT 1 FROM group_members gm WHERE gm.user_id = u.id AND gm.subject_id = $1)
             )
           ORDER BY u.name ASC`,
          [subjectId]
        ),
  ]);

  const bannedIds = new Set(bannedRows.map((b) => b.user_id));
  const activeStudents = studentRows.filter((s) => !bannedIds.has(s.id));
  const studentIds = activeStudents.map((s) => s.id);
  const lessonIds = lessons.map((l) => l.id);

  // 3. Progreso registrado para estos estudiantes y lecciones
  const progressRows =
    studentIds.length > 0 && lessonIds.length > 0
      ? await query<{ user_id: string; lesson_id: string; frame_id: string }>(
          `SELECT user_id, lesson_id, frame_id
           FROM progress
           WHERE user_id = ANY($1) AND lesson_id = ANY($2)`,
          [studentIds, lessonIds]
        )
      : [];

  // Mapa userId -> lessonId -> Set<frameId>
  const progressByUser = new Map<string, Map<string, Set<string>>>();
  for (const row of progressRows) {
    let byLesson = progressByUser.get(row.user_id);
    if (!byLesson) {
      byLesson = new Map();
      progressByUser.set(row.user_id, byLesson);
    }
    let frames = byLesson.get(row.lesson_id);
    if (!frames) {
      frames = new Set();
      byLesson.set(row.lesson_id, frames);
    }
    frames.add(row.frame_id);
  }

  const totalFramesAcrossCourse = lessons.reduce((acc, l) => acc + (l.frames?.length ?? 0), 0);

  // 4. Métricas por estudiante
  const studentsAnalytics: StudentAnalyticsItem[] = activeStudents.map((st) => {
    const byLesson = progressByUser.get(st.id);
    let completedFrames = 0;
    let completedLessons = 0;

    for (const lesson of lessons) {
      const frameCount = lesson.frames?.length ?? 0;
      const done = Math.min(byLesson?.get(lesson.id)?.size ?? 0, frameCount);
      completedFrames += done;
      if (frameCount > 0 && done >= frameCount) {
        completedLessons += 1;
      }
    }

    const completionPct =
      totalFramesAcrossCourse > 0
        ? Math.round((completedFrames / totalFramesAcrossCourse) * 100)
        : 0;

    return {
      userId: st.id,
      name: st.name,
      username: st.username,
      completedFrames,
      totalFrames: totalFramesAcrossCourse,
      completionPct,
      completedLessons,
      totalLessons: lessons.length,
      tier: classifyProgressTier(completionPct),
    };
  });

  // 5. Métricas por lección
  const lessonsAnalytics: LessonAnalyticsItem[] = lessons.map((lesson) => {
    const frameCount = lesson.frames?.length ?? 0;
    let sumPct = 0;
    let completedCount = 0;
    let startedCount = 0;

    for (const st of activeStudents) {
      const done = Math.min(progressByUser.get(st.id)?.get(lesson.id)?.size ?? 0, frameCount);
      if (done > 0) startedCount += 1;
      if (frameCount > 0 && done >= frameCount) completedCount += 1;
      sumPct += frameCount > 0 ? (done / frameCount) * 100 : 0;
    }

    return {
      lessonId: lesson.id,
      title: lesson.title,
      totalFrames: frameCount,
      averageCompletionPct:
        activeStudents.length > 0 ? Math.round(sumPct / activeStudents.length) : 0,
      completedStudents: completedCount,
      activeStudents: startedCount,
    };
  });

  const averageProgressPct =
    studentsAnalytics.length > 0
      ? Math.round(
          studentsAnalytics.reduce((acc, s) => acc + s.completionPct, 0) / studentsAnalytics.length
        )
      : 0;

  return {
    subjectId,
    subjectName,
    cohortId: effectiveCohortId,
    cohortName,
    summary: {
      totalStudents: studentsAnalytics.length,
      totalLessons: lessons.length,
      totalFrames: totalFramesAcrossCourse,
      averageProgressPct,
      highPerformersCount: studentsAnalytics.filter((s) => s.tier === 'destacado').length,
      inProgressCount: studentsAnalytics.filter((s) => s.tier === 'en-progreso').length,
      atRiskCount: studentsAnalytics.filter((s) => s.tier === 'en-riesgo').length,
    },
    lessons: lessonsAnalytics,
    students: studentsAnalytics,
  };
}
