import { NextResponse } from 'next/server';
import { queryOne } from '@/features/administration/server/database';

export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    await queryOne<{ ok: number }>('SELECT 1 AS ok');
    return NextResponse.json(
      {
        status: 'ok',
        version: '0.0.1-beta',
        database: 'connected',
        timestamp: new Date().toISOString(),
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      {
        status: 'degraded',
        version: '0.0.1-beta',
        database: 'unreachable',
        timestamp: new Date().toISOString(),
      },
      { status: 503 }
    );
  }
}
