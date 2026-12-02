import { requireUser, errorResponse } from '@/features/auth/server/auth';
import { userSupportResources } from '@/features/learning/server/access';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requireUser();
    const { searchParams } = new URL(request.url);
    const subjectId = searchParams.get('subjectId');
    if (!subjectId) {
      return Response.json([]);
    }
    const resources = await userSupportResources(user, subjectId);
    return Response.json(resources);
  } catch (error) {
    return errorResponse(error);
  }
}
