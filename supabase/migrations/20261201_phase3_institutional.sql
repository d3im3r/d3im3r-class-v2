-- Fase 3: Configuración global persistente, perfil/consentimiento y anuncios por cohorte

CREATE TABLE IF NOT EXISTS system_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  site_title TEXT NOT NULL DEFAULT 'Aula · d3im3r',
  institution_tagline TEXT NOT NULL DEFAULT 'Un espacio interactivo para aprender',
  default_palette TEXT NOT NULL DEFAULT 'default',
  default_theme_mode TEXT NOT NULL DEFAULT 'system',
  require_data_consent BOOLEAN NOT NULL DEFAULT false,
  rate_limit_enabled BOOLEAN NOT NULL DEFAULT true,
  rate_limit_user_per_min INTEGER NOT NULL DEFAULT 120,
  rate_limit_auth_per_min INTEGER NOT NULL DEFAULT 10,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS user_profiles (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  document_id TEXT,
  phone TEXT,
  data_consent BOOLEAN NOT NULL DEFAULT false,
  data_consent_at TEXT,
  updated_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS announcements (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  content TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  subject_id TEXT REFERENCES subjects(id) ON DELETE CASCADE,
  group_id TEXT REFERENCES subject_groups(id) ON DELETE CASCADE,
  pinned BOOLEAN NOT NULL DEFAULT false,
  author_id TEXT REFERENCES users(id) ON DELETE SET NULL,
  author_name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_announcements_subject_id ON announcements(subject_id);
CREATE INDEX IF NOT EXISTS idx_announcements_group_id ON announcements(group_id);
CREATE INDEX IF NOT EXISTS idx_announcements_pinned_created ON announcements(pinned DESC, created_at DESC);
