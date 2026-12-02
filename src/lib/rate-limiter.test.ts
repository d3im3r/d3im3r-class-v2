import test from 'node:test';
import assert from 'node:assert/strict';
import {
  checkRateLimit,
  checkWindowRateLimit,
  getAccountIpKey,
  getClientIpFromHeaders,
  resetRateLimitKey,
  resetRateLimitPrefix,
} from './rate-limiter';

test('extrae la IP real desde x-forwarded-for, x-real-ip y cf-connecting-ip', () => {
  assert.equal(
    getClientIpFromHeaders(new Headers({ 'x-forwarded-for': '203.0.113.5, 10.0.0.1' })),
    '203.0.113.5'
  );
  assert.equal(
    getClientIpFromHeaders(new Headers({ 'x-real-ip': '198.51.100.8' })),
    '198.51.100.8'
  );
  assert.equal(
    getClientIpFromHeaders(new Headers({ 'cf-connecting-ip': '192.0.2.44' })),
    '192.0.2.44'
  );
  assert.equal(getClientIpFromHeaders(new Headers()), '127.0.0.1');
});

test('aísla límites por Cuenta + IP sin bloquear otros alumnos bajo el mismo NAT', () => {
  const sharedIp = '186.155.10.20';
  const studentA = getAccountIpKey('auth_login', 'Ana.Lopez@sena.edu.co', sharedIp);
  const studentB = getAccountIpKey('auth_login', 'carlos.perez@sena.edu.co', sharedIp);

  resetRateLimitPrefix('auth_login:');

  assert.equal(studentA, 'auth_login:ana.lopez@sena.edu.co:186.155.10.20');
  assert.equal(checkWindowRateLimit(studentA, 2, 60).allowed, true);
  assert.equal(checkWindowRateLimit(studentA, 2, 60).allowed, true);

  const blockedA = checkWindowRateLimit(studentA, 2, 60);
  assert.equal(blockedA.allowed, false);
  assert.equal(blockedA.remaining, 0);
  assert.ok(blockedA.resetSeconds >= 1);

  // Otro alumno desde la misma IP pública sigue pudiendo ingresar
  const allowedB = checkWindowRateLimit(studentB, 2, 60);
  assert.equal(allowedB.allowed, true);
  assert.equal(allowedB.remaining, 1);

  // Al resetear la clave del estudiante A (ej. tras login o desbloqueo), se restablece el contador
  resetRateLimitKey(studentA);
  assert.equal(checkWindowRateLimit(studentA, 2, 60).allowed, true);

  resetRateLimitPrefix('auth_login:');
});

test('mantiene compatibilidad con la firma heredada checkRateLimit', () => {
  const key = 'legacy_test_key';
  resetRateLimitKey(key);

  const r1 = checkRateLimit(key, { windowMs: 60_000, max: 2 });
  const r2 = checkRateLimit(key, { windowMs: 60_000, max: 2 });
  const r3 = checkRateLimit(key, { windowMs: 60_000, max: 2 });

  assert.equal(r1.success, true);
  assert.equal(r1.remaining, 1);
  assert.equal(r2.success, true);
  assert.equal(r2.remaining, 0);
  assert.equal(r3.success, false);
  assert.equal(r3.remaining, 0);

  resetRateLimitKey(key);
});
