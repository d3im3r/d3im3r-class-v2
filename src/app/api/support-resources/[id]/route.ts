import { NextResponse } from 'next/server';
import {
  queryOne,
  downloadFromStorage,
  createSignedStorageUrl,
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

    // Comprobar permisos (tanto para docentes por asignatura como para estudiantes)
    if (user.role !== 'admin') {
      const allowedSubs = await userAccessibleSubjectIds(user);
      if (allowedSubs && !allowedSubs.has(resource.subject_id)) {
        throw new AppError('No tienes acceso a esta asignatura.', 403);
      }
      if (user.role === 'student') {
        const isBanned = await queryOne(
          'SELECT 1 FROM subject_bans WHERE user_id = $1 AND subject_id = $2',
          [user.id, resource.subject_id]
        );
        if (isBanned) {
          throw new AppError('Tu acceso a esta asignatura está restringido.', 403);
        }
        const memberGroup = await queryOne<{ group_id: string }>(
          'SELECT group_id FROM group_members WHERE user_id = $1 AND subject_id = $2',
          [user.id, resource.subject_id]
        );
        if (memberGroup) {
          const grp = await queryOne<{
            is_active: boolean | null;
            start_date: string | null;
            end_date: string | null;
          }>('SELECT is_active, start_date, end_date FROM subject_groups WHERE id = $1', [
            memberGroup.group_id,
          ]);
          if (grp) {
            const now = Date.now();
            if (
              grp.is_active === false ||
              (grp.start_date && now < new Date(grp.start_date).getTime()) ||
              (grp.end_date && now > new Date(grp.end_date).getTime())
            ) {
              throw new AppError('Tu cohorte no se encuentra activa en este momento.', 403);
            }
          }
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
    }

    const baseName = resource.title.replace(/[^a-zA-Z0-9_.-]/g, '_') || 'recurso';
    const pathExtMatch = /(\.[a-zA-Z0-9]{1,10})$/.exec(resource.path);
    const ext = pathExtMatch ? pathExtMatch[1] : '';
    const filename =
      ext && !baseName.toLowerCase().endsWith(ext.toLowerCase()) ? `${baseName}${ext}` : baseName;

    // Optimización Free Tier: redirigir directamente a URL firmada de Supabase Storage
    // para evitar doble egress y consumo de CPU/ancho de banda en Vercel Serverless.
    const signedUrl = await createSignedStorageUrl(MATERIALS_BUCKET, resource.path, 300, filename);
    if (signedUrl) {
      return new NextResponse(null, {
        status: 302,
        headers: {
          Location: signedUrl,
          'Cache-Control': 'private, no-store',
        },
      });
    }

    // Fallback: transmitir desde Storage si no se pudo generar URL firmada
    const { data, error, mime } = await downloadFromStorage(MATERIALS_BUCKET, resource.path);
    if (error || !data) {
      throw new AppError('Error al recuperar el archivo del almacenamiento.', 500);
    }

    const contentType = resource.mime || mime || 'application/octet-stream';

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
