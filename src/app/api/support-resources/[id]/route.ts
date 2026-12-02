import { NextResponse } from 'next/server';
import {
  queryOne,
  downloadFromStorage,
  MATERIALS_BUCKET,
  userAccessibleSubjectIds,
} from '@/features/administration/server/database';
import { requireUser, errorResponse, AppError } from '@/features/auth/server/auth';
import { canReadLesson } from '@/features/learning/server/access';

export const runtime = 'nodejs';

export async function GET(request: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const user = await requireUser();
    const { id } = await params;

    const resource = await queryOne<{
      id: string;
      subject_id: string;
      lesson_id: string | null;
      type: string;
      title: string;
      path: string | null;
      mime: string | null;
    }>(
      'SELECT id, subject_id, lesson_id, type, title, path, mime FROM support_resources WHERE id = $1',
      [id]
    );

    if (!resource) {
      throw new AppError('Recurso no encontrado.', 404);
    }

    if (resource.type === 'link') {
      throw new AppError('Este recurso es un enlace web, no un archivo descargable.', 400);
    }

    if (!resource.path) {
      throw new AppError('El archivo asociado a este recurso no está disponible.', 404);
    }

    // Comprobar permisos
    if (user.role !== 'admin' && user.role !== 'teacher') {
      const allowedSubs = await userAccessibleSubjectIds(user);
      if (allowedSubs && !allowedSubs.has(resource.subject_id)) {
        throw new AppError('No tienes acceso a esta asignatura.', 403);
      }
      if (resource.lesson_id) {
        const canRead = await canReadLesson(user, resource.lesson_id);
        if (!canRead) {
          throw new AppError(
            'Esta clase aún no está disponible o tu acceso está restringido.',
            403
          );
        }
      }
    }

    // Descargar de Storage
    const { data, error, mime } = await downloadFromStorage(MATERIALS_BUCKET, resource.path);
    if (error || !data) {
      throw new AppError('Error al recuperar el archivo del almacenamiento.', 500);
    }

    const contentType = resource.mime || mime || 'application/octet-stream';
    const filename = resource.title.replace(/[^a-zA-Z0-9_.-]/g, '_');

    return new NextResponse(data as any, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'private, max-age=3600',
      },
    });
  } catch (err: any) {
    return errorResponse(err);
  }
}
