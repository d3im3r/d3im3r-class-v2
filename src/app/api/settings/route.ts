import { currentUser, errorResponse, requireUser, sameOrigin } from '@/features/auth/server/auth';
import { getSystemSettings, updateSystemSettings } from '@/features/settings/server/settings';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const [settings, user] = await Promise.all([getSystemSettings(), currentUser()]);
    const payload =
      user?.role === 'admin'
        ? settings
        : {
            siteTitle: settings.siteTitle,
            institutionTagline: settings.institutionTagline,
            defaultPalette: settings.defaultPalette,
            defaultThemeMode: settings.defaultThemeMode,
            requireDataConsent: settings.requireDataConsent,
            updatedAt: settings.updatedAt,
          };
    return Response.json(payload, {
      headers: { 'Cache-Control': 'private, no-store', Vary: 'Cookie' },
    });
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
