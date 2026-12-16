import { requireUser, sameOrigin, errorResponse, AppError } from '@/features/auth/server/auth';
import { manage } from '@/features/administration/server/manage';

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const user = await requireUser();
    const body = (await request.json().catch(() => ({}))) as { code?: unknown };
    if (typeof body.code !== 'string' || !body.code.trim()) {
      throw new AppError('Introduce un código de inscripción válido.', 400);
    }
    const result = await manage({ action: 'joinGroupByCode', code: body.code }, user);
    return Response.json(result, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}
