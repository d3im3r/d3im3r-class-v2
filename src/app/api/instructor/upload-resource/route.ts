import {
  requirePermission,
  sameOrigin,
  errorResponse,
  AppError,
  text,
} from '@/features/auth/server/auth';
import {
  uploadToStorage,
  MATERIALS_BUCKET,
  execute,
  userAccessibleSubjectIds,
} from '@/features/administration/server/database';
import { randomUUID } from 'node:crypto';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const user = await requirePermission({ campus: ['manage'] });
    const formData = await request.formData();
    const file = formData.get('file') as File | null;
    const subjectId = text(formData.get('subjectId'), 'Materia');
    const lessonId = formData.get('lessonId') ? String(formData.get('lessonId')) : null;
    const title = text(formData.get('title'), 'Título del recurso');
    const description = formData.get('description') ? String(formData.get('description')) : null;

    if (!file) {
      throw new AppError('Debes seleccionar un archivo para subir.', 400);
    }

    const maxBytes = process.env.VERCEL ? 4 * 1024 * 1024 : 25 * 1024 * 1024;
    if (file.size > maxBytes) {
      const maxMb = Math.round(maxBytes / (1024 * 1024));
      throw new AppError(
        `El archivo supera el límite máximo permitido (${maxMb} MB). Para archivos más grandes, compártelo como enlace externo.`,
        413
      );
    }

    if (user.role === 'teacher') {
      const allowedSubs = await userAccessibleSubjectIds(user);
      if (!allowedSubs || !allowedSubs.has(subjectId)) {
        throw new AppError('No tienes permiso en esta asignatura.', 403);
      }
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const id = randomUUID();
    const safeName = file.name.replace(/[^a-zA-Z0-9_.-]/g, '_');
    const storagePath = `support/${subjectId}/${id}-${safeName}`;

    await uploadToStorage(
      MATERIALS_BUCKET,
      storagePath,
      buffer,
      file.type || 'application/octet-stream'
    );

    const now = new Date().toISOString();
    await execute(
      `INSERT INTO support_resources(id, subject_id, lesson_id, type, title, description, url, path, mime, size, created_at)
       VALUES ($1, $2, $3, 'file', $4, $5, NULL, $6, $7, $8, $9)`,
      [
        id,
        subjectId,
        lessonId,
        title,
        description,
        storagePath,
        file.type || 'application/octet-stream',
        file.size,
        now,
      ]
    );

    return Response.json({ ok: true, id, path: storagePath });
  } catch (error) {
    return errorResponse(error);
  }
}
