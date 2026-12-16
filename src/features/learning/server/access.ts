import {
  query,
  queryOne,
  lessonRecord,
  userAccessibleSubjectIds,
} from '@/features/administration/server/database';
import { hasPermission } from '@/features/auth/server/permissions';
import type {
  Catalog,
  Institution,
  Subject,
  Lesson,
  Block,
  SupportResource,
} from '@/features/catalog/model/types';
import type { User, Progress } from '@/features/auth/types';

const parseData = <T>(val: unknown): T => {
  if (typeof val === 'string') {
    return JSON.parse(val) as T;
  }
  return val as T;
};

export async function canReadLesson(user: User, id: string): Promise<boolean> {
  const row = await lessonRecord(id);
  if (!row) return false;
  if (user.role === 'admin') return true;

  const allowed = await userAccessibleSubjectIds(user);
  if (!allowed || !allowed.has(row.subject_id)) return false;
  if (hasPermission(user, { lesson: ['readDraft'] })) return true;
  if (!hasPermission(user, { lesson: ['readPublished'] })) return false;

  const isBanned = await queryOne(
    'SELECT 1 FROM subject_bans WHERE user_id = $1 AND subject_id = $2',
    [user.id, row.subject_id]
  );
  if (isBanned) return false;

  const data = parseData<Lesson>(row.data);

  // 1. Resolución de estado por Grupo
  const memberGroup = await queryOne<{ group_id: string }>(
    'SELECT group_id FROM group_members WHERE user_id = $1 AND subject_id = $2',
    [user.id, row.subject_id]
  );

  let effectiveStatus: string = row.status;
  let effectivePublishAt: string | null = data.publishAt ?? null;

  if (memberGroup) {
    const groupInfo = await queryOne<{
      start_date: string | null;
      end_date: string | null;
      is_active: boolean | null;
    }>('SELECT start_date, end_date, is_active FROM subject_groups WHERE id = $1', [
      memberGroup.group_id,
    ]);
    if (groupInfo) {
      if (groupInfo.is_active === false) return false;
      const now = Date.now();
      if (groupInfo.start_date) {
        const startTime = new Date(groupInfo.start_date).getTime();
        if (!isNaN(startTime) && now < startTime) return false;
      }
      if (groupInfo.end_date) {
        const endTime = new Date(groupInfo.end_date).getTime();
        if (!isNaN(endTime) && now > endTime) return false;
      }
    }

    const release = await queryOne<{ status: string; publish_at: string | null }>(
      'SELECT status, publish_at FROM group_lesson_releases WHERE group_id = $1 AND lesson_id = $2',
      [memberGroup.group_id, row.id]
    );
    if (release) {
      if (release.status === 'published' || release.status === 'draft') {
        effectiveStatus = release.status;
      }
      if (release.publish_at !== undefined) {
        effectivePublishAt = release.publish_at;
      }
    }
  }

  if (effectiveStatus !== 'published') return false;

  if (effectivePublishAt) {
    const pubTime = new Date(effectivePublishAt).getTime();
    if (!isNaN(pubTime) && Date.now() < pubTime) {
      return false;
    }
  }

  const topicEnrollments = await query<{ topic_id: string }>(
    'SELECT topic_id FROM topic_enrollments WHERE user_id = $1 AND subject_id = $2',
    [user.id, row.subject_id]
  );

  if (topicEnrollments.length > 0) {
    const allowedTopics = new Set(topicEnrollments.map((t) => t.topic_id));
    if (!allowedTopics.has(data.topicId)) {
      return false;
    }
  }

  return true;
}

export async function canReadResource(
  user: User,
  lessonId: string,
  resource: { mime: string; name: string }
): Promise<boolean> {
  if (!(await canReadLesson(user, lessonId))) return false;
  if (hasPermission(user, { lesson: ['downloadSource'] })) return true;
  const isDangerous = /\.(tex|sty|cls|bib|tikz|py|js|ts|zip)$/i.test(resource.name);
  if (isDangerous) return false;
  if (resource.mime.startsWith('image/')) return true;
  if (!hasPermission(user, { lesson: ['downloadMaterial'] })) return false;
  return resource.mime === 'application/pdf';
}

export function studentLesson(lesson: Lesson): Lesson {
  function visible(block: Block): Block {
    return {
      ...block,
      content: block.type === 'diagram' || block.children ? '' : block.content,
      children: block.children?.map(visible),
      items: block.items?.map((item) => item.map(visible)),
    };
  }
  return {
    ...lesson,
    pdf: '',
    source: '',
    diagnostics: [],
    frames: lesson.frames.map((frame) => ({
      ...frame,
      line: 0,
      blocks: (frame.blocks ?? []).map(visible),
    })),
  };
}

export async function userCatalog(
  user: User,
  options?: { includeFrames?: boolean }
): Promise<Catalog> {
  const includeFrames = options?.includeFrames ?? true;
  const canReadAll = user.role === 'admin';
  const canReadDraft = canReadAll || hasPermission(user, { lesson: ['readDraft'] });

  const rawSubjects = canReadAll
    ? await query<{ data: unknown }>('SELECT data FROM subjects')
    : await query<{ data: unknown }>(
        `SELECT s.data FROM subjects s 
         LEFT JOIN subject_bans b ON b.subject_id = s.id AND b.user_id = $1 
         WHERE (
           s.id IN (SELECT subject_id FROM enrollments WHERE user_id = $1)
           OR s.institution_id IN (SELECT institution_id FROM institution_members WHERE user_id = $1)
         )
         AND b.user_id IS NULL`,
        [user.id]
      );

  let subjects = rawSubjects.map((row) => parseData<Subject>(row.data));

  if (!canReadDraft) {
    const topicRows = await query<{ subject_id: string; topic_id: string }>(
      'SELECT subject_id, topic_id FROM topic_enrollments WHERE user_id = $1',
      [user.id]
    );

    if (topicRows.length > 0) {
      const allowedTopicsBySubject = new Map<string, Set<string>>();
      for (const tr of topicRows) {
        if (!allowedTopicsBySubject.has(tr.subject_id)) {
          allowedTopicsBySubject.set(tr.subject_id, new Set());
        }
        allowedTopicsBySubject.get(tr.subject_id)!.add(tr.topic_id);
      }

      subjects = subjects.map((s) => {
        const allowed = allowedTopicsBySubject.get(s.id);
        if (!allowed || allowed.size === 0) return s;
        return {
          ...s,
          topics: s.topics.filter((t) => allowed.has(t.id)),
        };
      });
    }
  }

  const ids = new Set(subjects.map((s) => s.id));
  const allowedTopicIdSet = new Set(subjects.flatMap((s) => s.topics.map((t) => t.id)));

  const institutionIds = new Set(subjects.map((s) => s.institutionId));

  if (!canReadAll) {
    const memberInsts = await query<{ institution_id: string }>(
      'SELECT institution_id FROM institution_members WHERE user_id = $1',
      [user.id]
    );
    for (const im of memberInsts) {
      institutionIds.add(im.institution_id);
    }
  }

  // Si el usuario no tiene materias accesibles y no es admin, evitamos consultas innecesarias
  if (ids.size === 0 && !canReadAll) {
    const rawInstitutions = await query<{ id: string; data: unknown }>(
      'SELECT id, data FROM institutions'
    );
    const institutions = rawInstitutions
      .map((row) => parseData<Institution>(row.data))
      .filter((i) => institutionIds.has(i.id));

    return { institutions, subjects, lessons: [] };
  }

  const userGroups = !canReadDraft
    ? await query<{ subject_id: string; group_id: string }>(
        'SELECT subject_id, group_id FROM group_members WHERE user_id = $1',
        [user.id]
      )
    : [];
  const userGroupBySubject = new Map<string, string>();
  for (const ug of userGroups) {
    userGroupBySubject.set(ug.subject_id, ug.group_id);
  }

  const groupIds = [...new Set(userGroups.map((ug) => ug.group_id))];
  const groupWindowRows =
    groupIds.length > 0
      ? await query<{
          id: string;
          is_active: boolean | null;
          start_date: string | null;
          end_date: string | null;
        }>(
          `SELECT id, is_active, start_date, end_date FROM subject_groups WHERE id IN (${groupIds.map((_, i) => `$${i + 1}`).join(',')})`,
          groupIds
        )
      : [];
  const blockedGroupIds = new Set<string>();
  const nowMs = Date.now();
  for (const grp of groupWindowRows) {
    if (grp.is_active === false) {
      blockedGroupIds.add(grp.id);
      continue;
    }
    if (grp.start_date) {
      const sMs = new Date(grp.start_date).getTime();
      if (!Number.isNaN(sMs) && nowMs < sMs) {
        blockedGroupIds.add(grp.id);
        continue;
      }
    }
    if (grp.end_date) {
      const eMs = new Date(grp.end_date).getTime();
      if (!Number.isNaN(eMs) && nowMs > eMs) {
        blockedGroupIds.add(grp.id);
      }
    }
  }

  const userReleases =
    groupIds.length > 0
      ? await query<{
          group_id: string;
          lesson_id: string;
          status: string;
          publish_at: string | null;
        }>(
          `SELECT group_id, lesson_id, status, publish_at FROM group_lesson_releases WHERE group_id IN (${groupIds.map((_, i) => `$${i + 1}`).join(',')})`,
          groupIds
        )
      : [];
  const releaseByGroupAndLesson = new Map<string, { status: string; publishAt: string | null }>();
  for (const rel of userReleases) {
    releaseByGroupAndLesson.set(`${rel.group_id}:${rel.lesson_id}`, {
      status: rel.status,
      publishAt: rel.publish_at,
    });
  }

  // Pre-cargar bloqueos de materias para evitar consultas N+1 en el bucle
  const bannedSubjectSet = new Set<string>();
  if (!canReadAll) {
    const bannedRows = await query<{ subject_id: string }>(
      'SELECT subject_id FROM subject_bans WHERE user_id = $1',
      [user.id]
    );
    for (const b of bannedRows) {
      bannedSubjectSet.add(b.subject_id);
    }
  }

  // Consulta optimizada a lecciones: en modo ligero (includeFrames=false), PostgreSQL
  // omite el arreglo JSONB `frames` antes de transmitir por red (~90% menos egress en Supabase Free).
  const lessonSelectCols = includeFrames
    ? `id, subject_id, status, revision, data, COALESCE(jsonb_array_length(data->'frames'), 0)::int AS frame_count`
    : `id, subject_id, status, revision, (data - 'frames' - 'diagnostics') AS data, COALESCE(jsonb_array_length(data->'frames'), 0)::int AS frame_count`;
  const rawLessons = canReadAll
    ? await query<{
        id: string;
        subject_id: string;
        status: string;
        revision: number;
        data: unknown;
        frame_count: number;
      }>(`SELECT ${lessonSelectCols} FROM lessons`)
    : await query<{
        id: string;
        subject_id: string;
        status: string;
        revision: number;
        data: unknown;
        frame_count: number;
      }>(`SELECT ${lessonSelectCols} FROM lessons WHERE subject_id = ANY($1)`, [Array.from(ids)]);

  const canReadPublished = hasPermission(user, { lesson: ['readPublished'] });
  const canInspectSource = hasPermission(user, { tools: ['inspectSource'] });
  const lessons: Lesson[] = [];

  for (const row of rawLessons) {
    if (bannedSubjectSet.has(row.subject_id)) continue;

    const parsed = parseData<Lesson>(row.data);
    const data: Lesson = {
      ...parsed,
      frames: Array.isArray(parsed.frames) ? parsed.frames : [],
      diagnostics: Array.isArray(parsed.diagnostics) ? parsed.diagnostics : [],
      revision: Number(row.revision ?? 1),
      frameCount: Number(row.frame_count ?? parsed.frames?.length ?? 0),
    };
    if (!canReadDraft && !allowedTopicIdSet.has(data.topicId)) {
      continue;
    }

    let effectiveStatus: 'draft' | 'published' = row.status === 'published' ? 'published' : 'draft';
    let effectivePublishAt: string | null = data.publishAt ?? null;

    const userGroupId = userGroupBySubject.get(row.subject_id);
    if (!canReadDraft && userGroupId && blockedGroupIds.has(userGroupId)) {
      continue;
    }
    if (userGroupId) {
      const rel = releaseByGroupAndLesson.get(`${userGroupId}:${row.id}`);
      if (rel) {
        if (rel.status === 'published' || rel.status === 'draft') {
          effectiveStatus = rel.status as 'draft' | 'published';
        }
        if (rel.publishAt !== undefined) {
          effectivePublishAt = rel.publishAt;
        }
      }
    }

    const isScheduledFuture =
      Boolean(effectivePublishAt) &&
      !isNaN(new Date(effectivePublishAt!).getTime()) &&
      Date.now() < new Date(effectivePublishAt!).getTime();

    if (effectiveStatus === 'published') {
      if (isScheduledFuture && !canReadDraft) {
        lessons.push({
          ...data,
          status: 'published',
          publishAt: effectivePublishAt,
          pdf: '',
          source: '',
          diagnostics: [],
          frames: [],
          frameCount: 0,
        });
      } else if (canReadDraft || canReadPublished) {
        lessons.push({
          ...data,
          status: effectiveStatus,
          publishAt: effectivePublishAt,
          ...(includeFrames ? {} : { frames: [] }),
        });
      }
    } else if (canReadDraft) {
      lessons.push({
        ...data,
        status: effectiveStatus,
        publishAt: effectivePublishAt,
        ...(includeFrames ? {} : { frames: [] }),
      });
    }
  }

  if (!canInspectSource) {
    for (let i = 0; i < lessons.length; i++) {
      if (lessons[i].frames.length > 0) {
        lessons[i] = studentLesson(lessons[i]);
      } else {
        lessons[i] = { ...lessons[i], pdf: '', source: '', diagnostics: [] };
      }
    }
  }

  lessons.sort((a, b) => (a.order ?? 0) - (b.order ?? 0));

  const rawInstitutions = await query<{ id: string; data: unknown }>(
    'SELECT id, data FROM institutions'
  );
  const institutions = rawInstitutions
    .map((row) => parseData<Institution>(row.data))
    .filter((i) => canReadAll || institutionIds.has(i.id));

  return { institutions, subjects, lessons };
}

/**
 * Carga bajo demanda una única clase con sus `frames` completos tras validar RBAC,
 * vigencia de cohorte, programación `publishAt` y saneamiento de fuentes para estudiantes.
 */
export async function userLessonDetail(user: User, lessonId: string): Promise<Lesson | null> {
  const allowed = await canReadLesson(user, lessonId);
  if (!allowed) return null;

  const row = await queryOne<{
    id: string;
    subject_id: string;
    status: string;
    revision: number;
    data: unknown;
  }>('SELECT id, subject_id, status, revision, data FROM lessons WHERE id = $1', [lessonId]);
  if (!row) return null;

  const parsed = parseData<Lesson>(row.data);
  const canReadDraft = user.role === 'admin' || hasPermission(user, { lesson: ['readDraft'] });

  let effectiveStatus: 'draft' | 'published' = row.status === 'published' ? 'published' : 'draft';
  let effectivePublishAt: string | null = parsed.publishAt ?? null;

  if (!canReadDraft) {
    const memberGroup = await queryOne<{ group_id: string }>(
      'SELECT group_id FROM group_members WHERE user_id = $1 AND subject_id = $2',
      [user.id, row.subject_id]
    );
    if (memberGroup) {
      const rel = await queryOne<{ status: string; publish_at: string | null }>(
        'SELECT status, publish_at FROM group_lesson_releases WHERE group_id = $1 AND lesson_id = $2',
        [memberGroup.group_id, lessonId]
      );
      if (rel) {
        if (rel.status === 'published' || rel.status === 'draft') {
          effectiveStatus = rel.status as 'draft' | 'published';
        }
        if (rel.publish_at !== undefined) {
          effectivePublishAt = rel.publish_at;
        }
      }
    }
  }

  const frames = Array.isArray(parsed.frames) ? parsed.frames : [];
  let lesson: Lesson = {
    ...parsed,
    frames,
    diagnostics: Array.isArray(parsed.diagnostics) ? parsed.diagnostics : [],
    status: effectiveStatus,
    publishAt: effectivePublishAt,
    revision: Number(row.revision ?? 1),
    frameCount: frames.length,
  };

  if (!hasPermission(user, { tools: ['inspectSource'] })) {
    lesson = studentLesson(lesson);
  }

  return lesson;
}

export async function userProgress(user: User): Promise<Progress> {
  if (!hasPermission(user, { progress: ['read'] })) return {};
  const result: Progress = {};

  const rows = await query<{ lesson_id: string; frame_id: string }>(
    'SELECT lesson_id, frame_id FROM progress WHERE user_id = $1',
    [user.id]
  );

  if (!rows.length) return result;

  // Evaluar permisos deduplicando por lección para evitar consultas N+1
  const distinctLessonIds = Array.from(new Set(rows.map((r) => r.lesson_id)));
  const readableMap = new Map<string, boolean>();

  await Promise.all(
    distinctLessonIds.map(async (lessonId) => {
      readableMap.set(lessonId, await canReadLesson(user, lessonId));
    })
  );

  for (const row of rows) {
    if (readableMap.get(row.lesson_id)) {
      (result[row.lesson_id] ??= []).push(row.frame_id);
    }
  }
  return result;
}

export async function userSupportResources(
  user: User,
  subjectId: string
): Promise<SupportResource[]> {
  const allowed = await userAccessibleSubjectIds(user);
  if (allowed && !allowed.has(subjectId)) return [];

  const raw = await query<SupportResource>(
    'SELECT id, subject_id AS "subjectId", lesson_id AS "lessonId", type, title, description, url, path, mime, size, created_at AS "createdAt" FROM support_resources WHERE subject_id = $1 ORDER BY created_at DESC',
    [subjectId]
  );

  const canReadAll = user.role === 'admin' || user.role === 'teacher';
  if (canReadAll) return raw;

  const isBanned = await queryOne(
    'SELECT 1 FROM subject_bans WHERE user_id = $1 AND subject_id = $2',
    [user.id, subjectId]
  );
  if (isBanned) return [];

  // Para estudiantes: si el grupo está expirado o inactivo, no tienen recursos
  const memberGroup = await queryOne<{ group_id: string }>(
    'SELECT group_id FROM group_members WHERE user_id = $1 AND subject_id = $2',
    [user.id, subjectId]
  );
  if (memberGroup) {
    const grp = await queryOne<{
      start_date: string | null;
      end_date: string | null;
      is_active: boolean | null;
    }>('SELECT start_date, end_date, is_active FROM subject_groups WHERE id = $1', [
      memberGroup.group_id,
    ]);
    if (grp) {
      if (grp.is_active === false) return [];
      const now = Date.now();
      if (
        grp.start_date &&
        !isNaN(new Date(grp.start_date).getTime()) &&
        now < new Date(grp.start_date).getTime()
      ) {
        return [];
      }
      if (
        grp.end_date &&
        !isNaN(new Date(grp.end_date).getTime()) &&
        now > new Date(grp.end_date).getTime()
      ) {
        return [];
      }
    }
  }

  // Filtrar recursos según candados de la lección
  const accessible: SupportResource[] = [];
  for (const r of raw) {
    if (!r.lessonId) {
      accessible.push(r);
    } else if (await canReadLesson(user, r.lessonId)) {
      accessible.push(r);
    }
  }
  return accessible;
}
