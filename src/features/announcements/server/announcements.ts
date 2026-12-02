import { randomUUID } from 'node:crypto';
import {
  execute,
  query,
  queryOne,
  userAccessibleSubjectIds,
} from '@/features/administration/server/database';
import { AppError } from '@/features/auth/server/auth';
import type { User } from '@/features/auth/types';

export type AnnouncementCategory = 'General' | 'Académico' | 'Urgente' | 'Eventos';

const VALID_CATEGORIES = new Set<AnnouncementCategory>([
  'General',
  'Académico',
  'Urgente',
  'Eventos',
]);

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  category: AnnouncementCategory;
  subjectId: string | null;
  subjectName: string | null;
  groupId: string | null;
  groupName: string | null;
  pinned: boolean;
  authorId: string | null;
  authorName: string;
  createdAt: string;
  updatedAt: string;
}

interface AnnouncementRow {
  id: string;
  title: string;
  content: string;
  category: string;
  subject_id: string | null;
  subject_data: unknown;
  group_id: string | null;
  group_name: string | null;
  pinned: boolean;
  author_id: string | null;
  author_name: string;
  created_at: string;
  updated_at: string;
}

function extractSubjectName(raw: unknown): string | null {
  if (!raw) return null;
  try {
    const obj = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return typeof obj?.name === 'string' ? obj.name : null;
  } catch {
    return null;
  }
}

function mapAnnouncementRow(row: AnnouncementRow): AnnouncementItem {
  const category = VALID_CATEGORIES.has(row.category as AnnouncementCategory)
    ? (row.category as AnnouncementCategory)
    : 'General';

  return {
    id: row.id,
    title: row.title,
    content: row.content,
    category,
    subjectId: row.subject_id,
    subjectName: extractSubjectName(row.subject_data),
    groupId: row.group_id,
    groupName: row.group_name ?? null,
    pinned: Boolean(row.pinned),
    authorId: row.author_id,
    authorName: row.author_name,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * Lista los anuncios visibles para el usuario aplicando el principio de mínimo privilegio:
 * - admin: todos los anuncios.
 * - teacher: globales + de sus asignaturas accesibles.
 * - student: globales + de sus asignaturas activas (no baneadas) y de sus cohortes (o sin cohorte).
 */
export async function listAnnouncementsForUser(user: User): Promise<AnnouncementItem[]> {
  const rows = await query<AnnouncementRow>(
    `SELECT a.id, a.title, a.content, a.category, a.subject_id, s.data AS subject_data,
            a.group_id, g.name AS group_name, a.pinned, a.author_id, a.author_name,
            a.created_at, a.updated_at
     FROM announcements a
     LEFT JOIN subjects s ON s.id = a.subject_id
     LEFT JOIN subject_groups g ON g.id = a.group_id
     ORDER BY a.pinned DESC, a.created_at DESC`
  );

  if (user.role === 'admin') {
    return rows.map(mapAnnouncementRow);
  }

  if (user.role === 'teacher') {
    const allowedSubjects = await userAccessibleSubjectIds(user);
    return rows
      .filter((row) => !row.subject_id || (allowedSubjects?.has(row.subject_id) ?? false))
      .map(mapAnnouncementRow);
  }

  // Estudiante: solo materias matriculadas y no baneadas + cohorte coincidente si aplica
  const [enrolledRows, banRows, memberRows] = await Promise.all([
    query<{ subject_id: string }>('SELECT subject_id FROM enrollments WHERE user_id = $1', [
      user.id,
    ]),
    query<{ subject_id: string }>('SELECT subject_id FROM subject_bans WHERE user_id = $1', [
      user.id,
    ]),
    query<{ group_id: string; subject_id: string }>(
      'SELECT group_id, subject_id FROM group_members WHERE user_id = $1',
      [user.id]
    ),
  ]);

  const bannedSubjects = new Set(banRows.map((b) => b.subject_id));
  const activeSubjects = new Set<string>();
  for (const e of enrolledRows) {
    if (!bannedSubjects.has(e.subject_id)) activeSubjects.add(e.subject_id);
  }
  const activeGroups = new Set<string>();
  for (const gm of memberRows) {
    if (!bannedSubjects.has(gm.subject_id)) {
      activeSubjects.add(gm.subject_id);
      activeGroups.add(gm.group_id);
    }
  }

  return rows
    .filter((row) => {
      if (!row.subject_id && !row.group_id) return true; // Anuncio institucional global
      if (row.subject_id && !activeSubjects.has(row.subject_id)) return false;
      if (row.group_id && !activeGroups.has(row.group_id)) return false;
      return true;
    })
    .map(mapAnnouncementRow);
}

async function assertCanManageScope(
  actor: User,
  subjectId: string | null,
  groupId: string | null
): Promise<void> {
  if (actor.role !== 'admin' && actor.role !== 'teacher') {
    throw new AppError('No tienes permiso para gestionar anuncios.', 403);
  }

  if (!subjectId && actor.role !== 'admin') {
    throw new AppError(
      'Solo un administrador puede publicar anuncios globales. Selecciona una asignatura.',
      403
    );
  }

  if (subjectId) {
    const allowed = await userAccessibleSubjectIds(actor);
    if (allowed !== null && !allowed.has(subjectId)) {
      throw new AppError('No tienes acceso a la asignatura seleccionada.', 403);
    }
    const exists = await queryOne<{ id: string }>('SELECT id FROM subjects WHERE id = $1', [
      subjectId,
    ]);
    if (!exists) throw new AppError('La asignatura seleccionada no existe.', 404);
  }

  if (groupId) {
    const grp = await queryOne<{ id: string; subject_id: string }>(
      'SELECT id, subject_id FROM subject_groups WHERE id = $1',
      [groupId]
    );
    if (!grp) throw new AppError('La cohorte seleccionada no existe.', 404);
    if (subjectId && grp.subject_id !== subjectId) {
      throw new AppError('La cohorte no pertenece a la asignatura seleccionada.', 400);
    }
  }
}

export async function createAnnouncement(
  actor: User,
  input: {
    title: string;
    content: string;
    category?: string;
    subjectId?: string | null;
    groupId?: string | null;
    pinned?: boolean;
  }
): Promise<AnnouncementItem> {
  const title = typeof input.title === 'string' ? input.title.trim() : '';
  const content = typeof input.content === 'string' ? input.content.trim() : '';

  if (!title || title.length > 160) {
    throw new AppError('El título debe tener entre 1 y 160 caracteres.', 400);
  }
  if (!content || content.length > 4000) {
    throw new AppError('El contenido debe tener entre 1 y 4000 caracteres.', 400);
  }

  const category: AnnouncementCategory = VALID_CATEGORIES.has(
    input.category as AnnouncementCategory
  )
    ? (input.category as AnnouncementCategory)
    : 'General';

  const subjectId = input.subjectId && input.subjectId !== 'global' ? input.subjectId : null;
  const groupId = input.groupId && input.groupId !== 'all' ? input.groupId : null;

  await assertCanManageScope(actor, subjectId, groupId);

  const id = randomUUID();
  const nowIso = new Date().toISOString();
  const pinned = Boolean(input.pinned);

  await execute(
    `INSERT INTO announcements (
      id, title, content, category, subject_id, group_id, pinned,
      author_id, author_name, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
    [id, title, content, category, subjectId, groupId, pinned, actor.id, actor.name, nowIso, nowIso]
  );

  const created = await queryOne<AnnouncementRow>(
    `SELECT a.id, a.title, a.content, a.category, a.subject_id, s.data AS subject_data,
            a.group_id, g.name AS group_name, a.pinned, a.author_id, a.author_name,
            a.created_at, a.updated_at
     FROM announcements a
     LEFT JOIN subjects s ON s.id = a.subject_id
     LEFT JOIN subject_groups g ON g.id = a.group_id
     WHERE a.id = $1`,
    [id]
  );

  if (!created) throw new AppError('No se pudo recuperar el anuncio creado.', 500);
  return mapAnnouncementRow(created);
}

export async function toggleAnnouncementPin(
  actor: User,
  id: string,
  pinned: boolean
): Promise<AnnouncementItem> {
  const existing = await queryOne<{
    id: string;
    subject_id: string | null;
    group_id: string | null;
  }>('SELECT id, subject_id, group_id FROM announcements WHERE id = $1', [id]);
  if (!existing) throw new AppError('Anuncio no encontrado.', 404);

  await assertCanManageScope(actor, existing.subject_id, existing.group_id);

  const nowIso = new Date().toISOString();
  await execute('UPDATE announcements SET pinned = $1, updated_at = $2 WHERE id = $3', [
    Boolean(pinned),
    nowIso,
    id,
  ]);

  const updated = await queryOne<AnnouncementRow>(
    `SELECT a.id, a.title, a.content, a.category, a.subject_id, s.data AS subject_data,
            a.group_id, g.name AS group_name, a.pinned, a.author_id, a.author_name,
            a.created_at, a.updated_at
     FROM announcements a
     LEFT JOIN subjects s ON s.id = a.subject_id
     LEFT JOIN subject_groups g ON g.id = a.group_id
     WHERE a.id = $1`,
    [id]
  );
  if (!updated) throw new AppError('Anuncio no encontrado.', 404);
  return mapAnnouncementRow(updated);
}

export async function deleteAnnouncement(actor: User, id: string): Promise<{ ok: true }> {
  const existing = await queryOne<{
    id: string;
    subject_id: string | null;
    group_id: string | null;
  }>('SELECT id, subject_id, group_id FROM announcements WHERE id = $1', [id]);
  if (!existing) throw new AppError('Anuncio no encontrado.', 404);

  await assertCanManageScope(actor, existing.subject_id, existing.group_id);
  await execute('DELETE FROM announcements WHERE id = $1', [id]);
  return { ok: true };
}
