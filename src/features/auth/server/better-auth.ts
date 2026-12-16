import dns from 'node:dns';
import net from 'node:net';
import { betterAuth } from 'better-auth';
import { username, admin, bearer } from 'better-auth/plugins';
import { nextCookies } from 'better-auth/next-js';
import { getPgPool } from '@/features/administration/server/database';
import { passwordHash, passwordMatches } from './auth';
import { ac, roles } from './permissions';

// Evita timeouts intermitentes de Happy Eyeballs (ETIMEDOUT / ENETUNREACH IPv6)
// al intercambiar el código OAuth con https://oauth2.googleapis.com/token en redes IPv4.
try {
  dns.setDefaultResultOrder('ipv4first');
  net.setDefaultAutoSelectFamilyAttemptTimeout?.(5000);
} catch {
  // Entornos sin soporte nativo de dns/net
}

function getDatabase() {
  return getPgPool();
}

function getTrustedOrigins() {
  const origins = [
    'http://localhost:3101',
    'http://127.0.0.1:3101',
    'http://localhost:3102',
    'http://127.0.0.1:3102',
    'http://localhost:3000',
    'http://127.0.0.1:3000',
    'https://d3im3r-class.vercel.app',
  ];
  if (process.env.BETTER_AUTH_URL) origins.push(process.env.BETTER_AUTH_URL);
  if (process.env.NEXT_PUBLIC_APP_URL) origins.push(process.env.NEXT_PUBLIC_APP_URL);
  if (process.env.VERCEL_URL) origins.push(`https://${process.env.VERCEL_URL}`);
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL)
    origins.push(`https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);
  return Array.from(new Set(origins.filter(Boolean)));
}

function getAllowedHosts(): string[] {
  const hosts = [
    'localhost:3101',
    '127.0.0.1:3101',
    'localhost:3102',
    '127.0.0.1:3102',
    'localhost:3000',
    '127.0.0.1:3000',
    'd3im3r-class.vercel.app',
    '*.vercel.app',
  ];
  const candidates = [
    process.env.BETTER_AUTH_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : undefined,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : undefined,
  ];
  for (const raw of candidates) {
    if (!raw) continue;
    try {
      hosts.push(new URL(raw).host);
    } catch {}
  }
  return Array.from(new Set(hosts));
}

function getAuthSecret(): string {
  const secret = process.env.BETTER_AUTH_SECRET ?? process.env.AULA_AUTH_SECRET;
  if (!secret) {
    if (process.env.NODE_ENV === 'production') {
      throw new Error(
        'Configuración de seguridad requerida: define BETTER_AUTH_SECRET o AULA_AUTH_SECRET en producción.'
      );
    }
    return 'aula-better-auth-default-secret-key-2026';
  }
  return secret;
}

function createAuth() {
  const googleClientId = process.env.GOOGLE_CLIENT_ID;
  const googleClientSecret = process.env.GOOGLE_CLIENT_SECRET;
  const hasGoogle = Boolean(googleClientId && googleClientSecret);

  return betterAuth({
    database: getDatabase(),
    secret: getAuthSecret(),
    baseURL: {
      allowedHosts: getAllowedHosts(),
      fallback:
        process.env.BETTER_AUTH_URL ?? process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3102',
      protocol: 'auto',
    },
    basePath: '/api/auth',
    trustedOrigins: getTrustedOrigins(),
    advanced: {
      ipAddress: {
        ipAddressHeaders: ['x-forwarded-for', 'x-real-ip', 'cf-connecting-ip'],
      },
    },
    emailAndPassword: {
      enabled: true,
      minPasswordLength: 6,
      maxPasswordLength: 256,
      password: {
        hash: async (password) => passwordHash(password),
        verify: async ({ password, hash }) => passwordMatches(password, hash),
      },
    },
    account: {
      accountLinking: {
        enabled: true,
        trustedProviders: ['google'],
      },
    },
    socialProviders: hasGoogle
      ? {
          google: {
            clientId: googleClientId!,
            clientSecret: googleClientSecret!,
          },
        }
      : undefined,
    session: {
      expiresIn: 7 * 86400,
      updateAge: 86400,
      cookieCache: {
        enabled: true,
        maxAge: 5 * 60,
      },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 60,
      storage: 'memory',
      customRules: {
        '/sign-in/email': {
          window: 60,
          max: 10,
        },
        '/sign-in/username': {
          window: 60,
          max: 10,
        },
      },
    },
    plugins: [
      username({
        minUsernameLength: 3,
        maxUsernameLength: 100,
        usernameValidator: (u) => /^[a-z0-9][a-z0-9@._+-]{2,99}$/i.test(u),
      }),
      admin({
        ac,
        roles,
        defaultRole: 'student',
        adminRoles: ['admin', 'teacher'],
      }),
      bearer(),
      nextCookies(),
    ],
  });
}

let instance: ReturnType<typeof createAuth> | undefined;

export function getAuth(): ReturnType<typeof createAuth> {
  if (!instance) instance = createAuth();
  return instance;
}
