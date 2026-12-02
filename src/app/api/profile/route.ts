import { errorResponse, requireUser, sameOrigin } from '@/features/auth/server/auth';
import { getUserProfileStatus, updateUserProfile } from '@/features/auth/server/profile';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const user = await requireUser();
    const status = await getUserProfileStatus(user.id);
    return Response.json(status, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const user = await requireUser();
    const body = await request.json();
    const profile = await updateUserProfile(user.id, {
      documentId: body?.documentId,
      phone: body?.phone,
      dataConsent: body?.dataConsent,
    });
    return Response.json({ ok: true, profile }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}
