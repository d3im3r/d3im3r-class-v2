import { cache } from 'react';
import { execute, queryOne } from '@/features/administration/server/database';
import { AppError } from '@/features/auth/server/auth';
import { isPalette, type Palette } from '@/features/theme/catalog';
import { setRateLimitConfig } from '@/lib/rate-limiter';

export type ThemeModePreference = 'system' | 'light' | 'dark';

export interface SystemSettings {
  siteTitle: string;
  institutionTagline: string;
  defaultPalette: Palette;
  defaultThemeMode: ThemeModePreference;
  requireDataConsent: boolean;
  rateLimitEnabled: boolean;
  rateLimitUserPerMin: number;
  rateLimitAuthPerMin: number;
  updatedAt: string;
}

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  siteTitle: 'Aula · d3im3r',
  institutionTagline: 'Un espacio interactivo para aprender',
  defaultPalette: 'default',
  defaultThemeMode: 'system',
  requireDataConsent: false,
  rateLimitEnabled: true,
  rateLimitUserPerMin: 120,
  rateLimitAuthPerMin: 10,
  updatedAt: new Date(0).toISOString(),
};

interface SystemSettingsRow {
  site_title: string;
  institution_tagline: string;
  default_palette: string;
  default_theme_mode: string;
  require_data_consent: boolean;
  rate_limit_enabled: boolean;
  rate_limit_user_per_min: number;
  rate_limit_auth_per_min: number;
  updated_at: string;
}

function mapRow(row: SystemSettingsRow | null): SystemSettings {
  if (!row) return { ...DEFAULT_SYSTEM_SETTINGS };
  const palette: Palette = isPalette(row.default_palette) ? row.default_palette : 'default';
  const mode: ThemeModePreference =
    row.default_theme_mode === 'light' || row.default_theme_mode === 'dark'
      ? row.default_theme_mode
      : 'system';

  return {
    siteTitle: row.site_title || DEFAULT_SYSTEM_SETTINGS.siteTitle,
    institutionTagline: row.institution_tagline || DEFAULT_SYSTEM_SETTINGS.institutionTagline,
    defaultPalette: palette,
    defaultThemeMode: mode,
    requireDataConsent: Boolean(row.require_data_consent),
    rateLimitEnabled: Boolean(row.rate_limit_enabled),
    rateLimitUserPerMin: Number(row.rate_limit_user_per_min) || 120,
    rateLimitAuthPerMin: Number(row.rate_limit_auth_per_min) || 10,
    updatedAt: row.updated_at || new Date(0).toISOString(),
  };
}

export async function getSystemSettings(): Promise<SystemSettings> {
  try {
    const row = await queryOne<SystemSettingsRow>(
      `SELECT site_title, institution_tagline, default_palette, default_theme_mode,
              require_data_consent, rate_limit_enabled, rate_limit_user_per_min,
              rate_limit_auth_per_min, updated_at
       FROM system_settings
       WHERE id = 'default'`
    );
    const settings = mapRow(row);
    setRateLimitConfig({
      enabled: settings.rateLimitEnabled,
      userRequestsPerMinute: settings.rateLimitUserPerMin,
      authRequestsPerMinute: settings.rateLimitAuthPerMin,
    });
    return settings;
  } catch {
    return { ...DEFAULT_SYSTEM_SETTINGS };
  }
}

/**
 * Versión deduplicada por request usando React.cache() para layouts y RSC.
 */
export const getCachedSystemSettings = cache(getSystemSettings);

export async function updateSystemSettings(
  input: Partial<Omit<SystemSettings, 'updatedAt'>>
): Promise<SystemSettings> {
  const current = await getSystemSettings();

  const siteTitle =
    typeof input.siteTitle === 'string' && input.siteTitle.trim()
      ? input.siteTitle.trim().slice(0, 120)
      : current.siteTitle;

  const institutionTagline =
    typeof input.institutionTagline === 'string' && input.institutionTagline.trim()
      ? input.institutionTagline.trim().slice(0, 200)
      : current.institutionTagline;

  const defaultPalette: Palette =
    input.defaultPalette !== undefined
      ? isPalette(input.defaultPalette)
        ? input.defaultPalette
        : (() => {
            throw new AppError('La paleta seleccionada no es válida.', 400);
          })()
      : current.defaultPalette;

  const defaultThemeMode: ThemeModePreference =
    input.defaultThemeMode !== undefined
      ? input.defaultThemeMode === 'system' ||
        input.defaultThemeMode === 'light' ||
        input.defaultThemeMode === 'dark'
        ? input.defaultThemeMode
        : (() => {
            throw new AppError('El modo de apariencia no es válido.', 400);
          })()
      : current.defaultThemeMode;

  const requireDataConsent =
    typeof input.requireDataConsent === 'boolean'
      ? input.requireDataConsent
      : current.requireDataConsent;

  const rateLimitEnabled =
    typeof input.rateLimitEnabled === 'boolean' ? input.rateLimitEnabled : current.rateLimitEnabled;

  const rateLimitUserPerMin =
    input.rateLimitUserPerMin !== undefined
      ? Math.max(20, Math.min(2000, Math.floor(Number(input.rateLimitUserPerMin) || 120)))
      : current.rateLimitUserPerMin;

  const rateLimitAuthPerMin =
    input.rateLimitAuthPerMin !== undefined
      ? Math.max(3, Math.min(200, Math.floor(Number(input.rateLimitAuthPerMin) || 10)))
      : current.rateLimitAuthPerMin;

  const nowIso = new Date().toISOString();

  await execute(
    `INSERT INTO system_settings (
      id, site_title, institution_tagline, default_palette, default_theme_mode,
      require_data_consent, rate_limit_enabled, rate_limit_user_per_min,
      rate_limit_auth_per_min, updated_at
    ) VALUES ('default', $1, $2, $3, $4, $5, $6, $7, $8, $9)
    ON CONFLICT (id) DO UPDATE SET
      site_title = EXCLUDED.site_title,
      institution_tagline = EXCLUDED.institution_tagline,
      default_palette = EXCLUDED.default_palette,
      default_theme_mode = EXCLUDED.default_theme_mode,
      require_data_consent = EXCLUDED.require_data_consent,
      rate_limit_enabled = EXCLUDED.rate_limit_enabled,
      rate_limit_user_per_min = EXCLUDED.rate_limit_user_per_min,
      rate_limit_auth_per_min = EXCLUDED.rate_limit_auth_per_min,
      updated_at = EXCLUDED.updated_at`,
    [
      siteTitle,
      institutionTagline,
      defaultPalette,
      defaultThemeMode,
      requireDataConsent,
      rateLimitEnabled,
      rateLimitUserPerMin,
      rateLimitAuthPerMin,
      nowIso,
    ]
  );

  const next: SystemSettings = {
    siteTitle,
    institutionTagline,
    defaultPalette,
    defaultThemeMode,
    requireDataConsent,
    rateLimitEnabled,
    rateLimitUserPerMin,
    rateLimitAuthPerMin,
    updatedAt: nowIso,
  };

  setRateLimitConfig({
    enabled: next.rateLimitEnabled,
    userRequestsPerMinute: next.rateLimitUserPerMin,
    authRequestsPerMinute: next.rateLimitAuthPerMin,
  });

  return next;
}
