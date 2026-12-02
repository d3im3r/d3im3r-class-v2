import type { NextRequest } from 'next/server';

export type RateLimitOptions = {
  windowMs: number;
  max: number;
};

export interface RateLimitConfig {
  enabled: boolean;
  userRequestsPerMinute: number;
  authRequestsPerMinute: number;
}

export interface WindowRateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetSeconds: number;
  total: number;
}

type RateLimitRecord = {
  count: number;
  resetAt: number;
};

// Almacén en memoria para limitar ráfagas de solicitudes abusivas
const store = new Map<string, RateLimitRecord>();

let activeRateLimitConfig: RateLimitConfig = {
  enabled: true,
  userRequestsPerMinute: 120,
  authRequestsPerMinute: 10,
};

// Limpieza periódica de claves expiradas para evitar fugas de memoria
if (typeof setInterval !== 'undefined') {
  setInterval(() => {
    const now = Date.now();
    for (const [key, entry] of store.entries()) {
      if (now > entry.resetAt) {
        store.delete(key);
      }
    }
  }, 60_000).unref?.();
}

export function setRateLimitConfig(config: Partial<RateLimitConfig>): void {
  activeRateLimitConfig = { ...activeRateLimitConfig, ...config };
}

export function getRateLimitConfig(): RateLimitConfig {
  return activeRateLimitConfig;
}

/**
 * Obtiene la IP real del cliente considerando proxies y balanceadores (desde Headers genéricos).
 */
export function getClientIpFromHeaders(headersList: { get(name: string): string | null }): string {
  const forwardedFor = headersList.get('x-forwarded-for');
  if (forwardedFor) {
    const ip = forwardedFor.split(',')[0]?.trim();
    if (ip) return ip;
  }
  const realIp = headersList.get('x-real-ip');
  if (realIp?.trim()) return realIp.trim();

  const cfConnectingIp = headersList.get('cf-connecting-ip');
  if (cfConnectingIp?.trim()) return cfConnectingIp.trim();

  return '127.0.0.1';
}

/**
 * Obtiene la IP real del cliente desde una solicitud NextRequest o Request estándar.
 */
export function getClientIp(request: NextRequest | Request): string {
  return getClientIpFromHeaders(request.headers);
}

/**
 * Genera una clave combinada estricta de Cuenta + IP para evitar bloqueos colectivos
 * en redes con IP pública compartida (NAT de aulas, WiFi institucional).
 */
export function getAccountIpKey(prefix: string, account: string, ip: string): string {
  const normAccount = account.trim().toLowerCase();
  const normIp = ip.trim();
  return `${prefix}:${normAccount}:${normIp}`;
}

/**
 * Verifica el límite de peticiones en una ventana en segundos, devolviendo
 * metadatos listos para encabezados HTTP estándar (Retry-After, X-RateLimit-*).
 */
export function checkWindowRateLimit(
  key: string,
  limit: number,
  windowSeconds = 60
): WindowRateLimitResult {
  const now = Date.now();
  const windowMs = windowSeconds * 1000;
  const record = store.get(key);

  if (!record || now > record.resetAt) {
    const newRecord: RateLimitRecord = {
      count: 1,
      resetAt: now + windowMs,
    };
    store.set(key, newRecord);
    return {
      allowed: true,
      limit,
      remaining: Math.max(0, limit - 1),
      resetSeconds: windowSeconds,
      total: 1,
    };
  }

  record.count += 1;
  const remaining = Math.max(0, limit - record.count);
  const resetSeconds = Math.max(1, Math.ceil((record.resetAt - now) / 1000));
  const allowed = record.count <= limit;

  return {
    allowed,
    limit,
    remaining,
    resetSeconds,
    total: record.count,
  };
}

/**
 * Verifica si una clave (IP o identificador de usuario) ha superado el límite de llamadas.
 * Mantiene compatibilidad con la firma histórica del proyecto.
 */
export function checkRateLimit(
  key: string,
  options: RateLimitOptions = { windowMs: 60_000, max: 30 }
): {
  success: boolean;
  remaining: number;
  resetAt: number;
} {
  const now = Date.now();
  const entry = store.get(key);

  if (!entry || now > entry.resetAt) {
    const newEntry = { count: 1, resetAt: now + options.windowMs };
    store.set(key, newEntry);
    return {
      success: true,
      remaining: Math.max(0, options.max - 1),
      resetAt: newEntry.resetAt,
    };
  }

  if (entry.count >= options.max) {
    return {
      success: false,
      remaining: 0,
      resetAt: entry.resetAt,
    };
  }

  entry.count += 1;
  return {
    success: true,
    remaining: Math.max(0, options.max - entry.count),
    resetAt: entry.resetAt,
  };
}

/**
 * Reinicia el contador para una clave específica (ej. tras login exitoso).
 */
export function resetRateLimitKey(key: string): void {
  store.delete(key);
}

/**
 * Reinicia todas las claves que comiencen con un prefijo específico.
 */
export function resetRateLimitPrefix(prefix: string): void {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) {
      store.delete(key);
    }
  }
}

/**
 * Retorna estadísticas generales del almacén en memoria.
 */
export function getRateLimitStats(): { activeTrackedKeys: number } {
  return {
    activeTrackedKeys: store.size,
  };
}
