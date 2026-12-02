import {
  errorResponse,
  requirePermission,
  requireUser,
  sameOrigin,
} from '@/features/auth/server/auth';
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncementsForUser,
  toggleAnnouncementPin,
} from '@/features/announcements/server/announcements';

export const runtime = 'nodejs';

export async function GET() {
  try {
    const user = await requireUser();
    const announcements = await listAnnouncementsForUser(user);
    return Response.json({ announcements }, { headers: { 'Cache-Control': 'no-store' } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    sameOrigin(request);
    const user = await requirePermission({ campus: ['manage'] });
    const body = await request.json();
    const created = await createAnnouncement(user, {
      title: body?.title,
      content: body?.content,
      category: body?.category,
      subjectId: body?.subjectId,
      groupId: body?.groupId,
      pinned: body?.pinned,
    });
    return Response.json({ announcement: created }, { status: 201 });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function PATCH(request: Request) {
  try {
    sameOrigin(request);
    const user = await requirePermission({ campus: ['manage'] });
    const body = await request.json();
    const updated = await toggleAnnouncementPin(
      user,
      String(body?.id ?? ''),
      Boolean(body?.pinned)
    );
    return Response.json({ announcement: updated });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function DELETE(request: Request) {
  try {
    sameOrigin(request);
    const user = await requirePermission({ campus: ['manage'] });
    const url = new URL(request.url);
    const id = url.searchParams.get('id') ?? '';
    await deleteAnnouncement(user, id);
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
