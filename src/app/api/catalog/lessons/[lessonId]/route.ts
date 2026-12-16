import { createHash } from 'node:crypto';
import { requireUser, errorResponse, AppError } from '@/features/auth/server/auth';
import { userLessonDetail } from '@/features/learning/server/access';

export const runtime = 'nodejs';

export async function GET(request: Request, { params }: { params: Promise<{ lessonId: string }> }) {
  try {
    const user = await requireUser();
    const { lessonId } = await params;
    const lesson = await userLessonDetail(user, lessonId);
    if (!lesson) {
      throw new AppError('Clase no encontrada o no disponible.', 404);
    }

    const body = JSON.stringify(lesson);
    const hash = createHash('sha256').update(body).digest('hex').slice(0, 16);
    const etag = `"lesson-${lesson.id}-r${lesson.revision ?? 1}-${hash}"`;
    const headers = {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'private, max-age=60, stale-while-revalidate=300',
      ETag: etag,
      Vary: 'Cookie',
    };

    if (request.headers.get('if-none-match') === etag) {
      return new Response(null, { status: 304, headers });
    }
    return new Response(body, { headers });
  } catch (error) {
    return errorResponse(error);
  }
}
