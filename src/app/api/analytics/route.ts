import { errorResponse, requirePermission } from '@/features/auth/server/auth';
import { getCourseAnalytics } from '@/features/analytics/server/analytics';

export const runtime = 'nodejs';

export async function GET(request: Request) {
  try {
    const user = await requirePermission({ campus: ['manage'] });
    const url = new URL(request.url);
    const subjectId = url.searchParams.get('subjectId') ?? '';
    const cohortId = url.searchParams.get('cohortId');
    const report = await getCourseAnalytics(user, subjectId, cohortId);
    return Response.json(report, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}
