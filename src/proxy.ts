import { NextRequest, NextResponse } from 'next/server';
import { getSessionCookie } from 'better-auth/cookies';
import { checkWindowRateLimit, getClientIp, getRateLimitConfig } from '@/lib/rate-limiter';

const SESSION_COOKIE_NAME = process.env.AULA_SESSION_COOKIE ?? 'aula_session';

function hasAnySessionCookie(request: NextRequest): boolean {
  if (request.cookies.get(SESSION_COOKIE_NAME)?.value) {
    return true;
  }
  return Boolean(getSessionCookie(request));
}

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = hasAnySessionCookie(request);

  // 1. Fast-path perimetral para /instructor: sin cookie de sesión redirige a inicio
  if (pathname === '/instructor' || pathname.startsWith('/instructor/')) {
    if (!hasSession) {
      return NextResponse.redirect(new URL('/', request.url));
    }
  }

  // 2. Rate limiting perimetral consciente de aulas / redes NAT institucionales
  const rlConfig = getRateLimitConfig();
  if (rlConfig.enabled && pathname.startsWith('/api/') && pathname !== '/api/health') {
    const clientIp = getClientIp(request);

    let rateKey: string;
    let rateLimit: number;

    if (pathname.startsWith('/api/auth')) {
      // Umbral amplio por IP para permitir que 30-50 alumnos inicien sesión
      // simultáneamente desde el mismo salón; la protección estricta por
      // (Cuenta + IP) se aplica en /api/auth/login.
      rateKey = `auth_perimeter:${clientIp}`;
      rateLimit = Math.max(300, rlConfig.authRequestsPerMinute * 30);
    } else if (hasSession) {
      // Tráfico autenticado general (subidas, progreso, panel docente)
      const sessionFingerprint =
        request.cookies.get(SESSION_COOKIE_NAME)?.value?.slice(0, 12) ??
        getSessionCookie(request)?.slice(0, 12) ??
        'session';
      rateKey = `api_session:${sessionFingerprint}:${clientIp}`;
      rateLimit = Math.max(120, rlConfig.userRequestsPerMinute);
    } else {
      // Tráfico anónimo a endpoints públicos (/api/invite, /api/logos, etc.)
      rateKey = `api_public:${clientIp}`;
      rateLimit = Math.max(300, rlConfig.userRequestsPerMinute * 3);
    }

    const rateResult = checkWindowRateLimit(rateKey, rateLimit, 60);
    if (!rateResult.allowed) {
      return NextResponse.json(
        {
          error:
            'Demasiadas peticiones desde esta conexión. Por motivos de seguridad, espera unos segundos e intenta nuevamente.',
          retryAfter: rateResult.resetSeconds,
        },
        {
          status: 429,
          headers: {
            'Retry-After': rateResult.resetSeconds.toString(),
            'X-RateLimit-Limit': rateResult.limit.toString(),
            'X-RateLimit-Remaining': '0',
            'X-RateLimit-Reset': rateResult.resetSeconds.toString(),
          },
        }
      );
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/instructor', '/instructor/:path*', '/api/:path*'],
};
