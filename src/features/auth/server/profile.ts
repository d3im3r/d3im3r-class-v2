import { execute, queryOne } from '@/features/administration/server/database';
import { AppError } from '@/features/auth/server/auth';
import { getSystemSettings } from '@/features/settings/server/settings';

export interface UserProfile {
  userId: string;
  documentId: string | null;
  phone: string | null;
  dataConsent: boolean;
  dataConsentAt: string | null;
  updatedAt: string | null;
}

export interface ProfileStatusResponse {
  profile: UserProfile;
  requireDataConsent: boolean;
  needsOnboarding: boolean;
}

export async function getUserProfileStatus(userId: string): Promise<ProfileStatusResponse> {
  const [row, settings] = await Promise.all([
    queryOne<{
      user_id: string;
      document_id: string | null;
      phone: string | null;
      data_consent: boolean;
      data_consent_at: string | null;
      updated_at: string;
    }>(
      `SELECT user_id, document_id, phone, data_consent, data_consent_at, updated_at
       FROM user_profiles
       WHERE user_id = $1`,
      [userId]
    ),
    getSystemSettings(),
  ]);

  const profile: UserProfile = {
    userId,
    documentId: row?.document_id ?? null,
    phone: row?.phone ?? null,
    dataConsent: Boolean(row?.data_consent),
    dataConsentAt: row?.data_consent_at ?? null,
    updatedAt: row?.updated_at ?? null,
  };

  const needsOnboarding = settings.requireDataConsent && !profile.dataConsent;

  return {
    profile,
    requireDataConsent: settings.requireDataConsent,
    needsOnboarding,
  };
}

export async function updateUserProfile(
  userId: string,
  input: {
    documentId?: string | null;
    phone?: string | null;
    dataConsent?: boolean;
  }
): Promise<UserProfile> {
  const existing = await getUserProfileStatus(userId);
  const nowIso = new Date().toISOString();

  const documentId =
    input.documentId !== undefined
      ? input.documentId && input.documentId.trim()
        ? input.documentId.trim().slice(0, 40)
        : null
      : existing.profile.documentId;

  const phone =
    input.phone !== undefined
      ? input.phone && input.phone.trim()
        ? input.phone.trim().slice(0, 30)
        : null
      : existing.profile.phone;

  const dataConsent =
    typeof input.dataConsent === 'boolean' ? input.dataConsent : existing.profile.dataConsent;

  if (existing.requireDataConsent && !dataConsent) {
    throw new AppError(
      'Debes autorizar el tratamiento de datos personales para continuar en la plataforma.',
      400
    );
  }

  const dataConsentAt = dataConsent
    ? (existing.profile.dataConsentAt ?? nowIso)
    : existing.profile.dataConsentAt;

  await execute(
    `INSERT INTO user_profiles (user_id, document_id, phone, data_consent, data_consent_at, updated_at)
     VALUES ($1, $2, $3, $4, $5, $6)
     ON CONFLICT (user_id) DO UPDATE SET
       document_id = EXCLUDED.document_id,
       phone = EXCLUDED.phone,
       data_consent = EXCLUDED.data_consent,
       data_consent_at = EXCLUDED.data_consent_at,
       updated_at = EXCLUDED.updated_at`,
    [userId, documentId, phone, dataConsent, dataConsentAt, nowIso]
  );

  return {
    userId,
    documentId,
    phone,
    dataConsent,
    dataConsentAt,
    updatedAt: nowIso,
  };
}
