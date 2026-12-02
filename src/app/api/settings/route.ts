import { errorResponse, requireUser, sameOrigin } from '@/features/auth/server/auth';
import { getSystemSettings, updateSystemSettings } from '@/features/settings/server/settings';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const settings = await getSystemSettings();
    return Response.json(settings, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    await requireUser('admin');
    const body = await request.json();
    const updated = await updateSystemSettings(body ?? {});
    return Response.json(updated, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}
