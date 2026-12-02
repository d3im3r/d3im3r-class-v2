import type { User } from '@/features/auth/types';
import type { Institution, Subject, SubjectGroup } from '@/features/catalog/model/types';

export type StudentGroupBy = 'subject' | 'group' | 'none';

export type StudentFilterCriteria = {
  query: string;
  institutionId: string;
  subjectId: string;
  groupId: string;
};

export type StudentBucket = {
  id: string;
  title: string;
  subtitle?: string;
  badge?: string;
  kind: 'subject' | 'group' | 'unassigned' | 'all';
  students: User[];
};

export type StudentFilterContext = {
  students: User[];
  institutions: Institution[];
  subjects: Subject[];
  enrollments: { userId: string; subjectId: string }[];
  institutionMembers?: { userId: string; institutionId: string }[];
  groups?: SubjectGroup[];
  groupMembers?: { groupId: string; userId: string; subjectId: string }[];
};

function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export function filterStudents(ctx: StudentFilterContext, criteria: StudentFilterCriteria): User[] {
  const { students, subjects, enrollments, institutionMembers = [], groupMembers = [] } = ctx;

  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const enrollmentsByUser = new Map<string, Set<string>>();
  for (const e of enrollments) {
    let set = enrollmentsByUser.get(e.userId);
    if (!set) {
      set = new Set();
      enrollmentsByUser.set(e.userId, set);
    }
    set.add(e.subjectId);
  }

  const instByUser = new Map<string, Set<string>>();
  for (const m of institutionMembers) {
    let set = instByUser.get(m.userId);
    if (!set) {
      set = new Set();
      instByUser.set(m.userId, set);
    }
    set.add(m.institutionId);
  }
  for (const e of enrollments) {
    const subj = subjectById.get(e.subjectId);
    if (!subj) continue;
    let set = instByUser.get(e.userId);
    if (!set) {
      set = new Set();
      instByUser.set(e.userId, set);
    }
    set.add(subj.institutionId);
  }

  const normalizedQuery = normalizeSearch(criteria.query);

  return students
    .filter((u) => {
      if (normalizedQuery) {
        const hay = normalizeSearch(`${u.name} ${u.username}`);
        if (!hay.includes(normalizedQuery)) return false;
      }

      if (criteria.institutionId) {
        const userInsts = instByUser.get(u.id);
        if (!userInsts || !userInsts.has(criteria.institutionId)) return false;
      }

      const userSubs = enrollmentsByUser.get(u.id) ?? new Set<string>();
      if (criteria.subjectId === '__unassigned__') {
        if (userSubs.size > 0) return false;
      } else if (criteria.subjectId) {
        if (!userSubs.has(criteria.subjectId)) return false;
      }

      if (criteria.groupId === '__no_group__') {
        const hasGroup = groupMembers.some(
          (gm) =>
            gm.userId === u.id &&
            (!criteria.subjectId ||
              criteria.subjectId === '__unassigned__' ||
              gm.subjectId === criteria.subjectId)
        );
        if (hasGroup) return false;
      } else if (criteria.groupId) {
        const inGroup = groupMembers.some(
          (gm) => gm.userId === u.id && gm.groupId === criteria.groupId
        );
        if (!inGroup) return false;
      }

      return true;
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }));
}

export function groupStudents(
  filteredStudents: User[],
  ctx: StudentFilterContext,
  criteria: StudentFilterCriteria,
  groupBy: StudentGroupBy
): StudentBucket[] {
  if (filteredStudents.length === 0) return [];

  if (groupBy === 'none') {
    return [
      {
        id: 'all',
        title: 'Listado de alumnos',
        kind: 'all',
        students: filteredStudents,
      },
    ];
  }

  const instById = new Map(ctx.institutions.map((i) => [i.id, i]));
  const subjectById = new Map(ctx.subjects.map((s) => [s.id, s]));

  if (groupBy === 'group') {
    const groups = ctx.groups ?? [];
    const groupMembers = ctx.groupMembers ?? [];
    const relevantGroups = groups.filter((g) => {
      if (criteria.groupId && criteria.groupId !== '__no_group__' && g.id !== criteria.groupId) {
        return false;
      }
      if (
        criteria.subjectId &&
        criteria.subjectId !== '__unassigned__' &&
        g.subjectId !== criteria.subjectId
      ) {
        return false;
      }
      if (criteria.institutionId) {
        const subj = subjectById.get(g.subjectId);
        if (subj && subj.institutionId !== criteria.institutionId) return false;
      }
      return true;
    });

    const buckets: StudentBucket[] = [];
    const placedUserIds = new Set<string>();

    for (const grp of relevantGroups) {
      const memberIds = new Set(
        groupMembers.filter((gm) => gm.groupId === grp.id).map((gm) => gm.userId)
      );
      const members = filteredStudents.filter((u) => memberIds.has(u.id));
      if (members.length === 0) continue;
      for (const m of members) placedUserIds.add(m.id);
      const subj = subjectById.get(grp.subjectId);
      const inst = subj ? instById.get(subj.institutionId) : undefined;
      buckets.push({
        id: `group:${grp.id}`,
        title: grp.name,
        subtitle: subj ? `${subj.name} (${subj.code})` : undefined,
        badge: inst?.shortName,
        kind: 'group',
        students: members,
      });
    }

    const withoutGroup = filteredStudents.filter((u) => !placedUserIds.has(u.id));
    if (withoutGroup.length > 0) {
      buckets.push({
        id: 'group:__no_group__',
        title: 'Sin cohorte / grupo asignado',
        subtitle: 'Alumnos matriculados sin pertenencia a una cohorte específica',
        kind: 'unassigned',
        students: withoutGroup,
      });
    }

    return buckets;
  }

  // groupBy === 'subject'
  const relevantSubjects = ctx.subjects.filter((s) => {
    if (criteria.institutionId && s.institutionId !== criteria.institutionId) return false;
    if (
      criteria.subjectId &&
      criteria.subjectId !== '__unassigned__' &&
      s.id !== criteria.subjectId
    )
      return false;
    return true;
  });

  const buckets: StudentBucket[] = [];
  const placedUserIds = new Set<string>();

  for (const subj of relevantSubjects) {
    const enrolledIds = new Set(
      ctx.enrollments.filter((e) => e.subjectId === subj.id).map((e) => e.userId)
    );
    const members = filteredStudents.filter((u) => enrolledIds.has(u.id));
    if (members.length === 0) continue;
    for (const m of members) placedUserIds.add(m.id);
    const inst = instById.get(subj.institutionId);
    buckets.push({
      id: `subject:${subj.id}`,
      title: subj.name,
      subtitle: subj.code,
      badge: inst?.shortName,
      kind: 'subject',
      students: members,
    });
  }

  const unassigned = filteredStudents.filter((u) => !placedUserIds.has(u.id));
  if (unassigned.length > 0) {
    buckets.push({
      id: 'subject:__unassigned__',
      title: 'Sin materias asignadas',
      subtitle: 'Alumnos pendientes de asignación a una asignatura',
      kind: 'unassigned',
      students: unassigned,
    });
  }

  return buckets;
}

export function paginateItems<T>(items: T[], page: number, pageSize: number) {
  const safeSize = Math.max(1, pageSize);
  const totalPages = Math.max(1, Math.ceil(items.length / safeSize));
  const safePage = Math.min(Math.max(1, page), totalPages);
  const startIndex = (safePage - 1) * safeSize;
  const endIndex = Math.min(startIndex + safeSize, items.length);
  return {
    page: safePage,
    totalPages,
    startIndex,
    endIndex,
    items: items.slice(startIndex, endIndex),
  };
}
