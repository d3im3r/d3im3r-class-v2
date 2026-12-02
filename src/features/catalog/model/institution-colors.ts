export const INSTITUTION_COLORS = [
  { id: 'blue', label: 'Azul', hex: '#3b82f6', bgLight: '#eff6ff', textLight: '#1d4ed8' },
  { id: 'green', label: 'Verde', hex: '#16a34a', bgLight: '#f0fdf4', textLight: '#15803d' },
  {
    id: 'amber',
    label: 'Ámbar / Dorado',
    hex: '#d97706',
    bgLight: '#fffbeb',
    textLight: '#b45309',
  },
  { id: 'purple', label: 'Púrpura', hex: '#7c3aed', bgLight: '#f5f3ff', textLight: '#6d28d9' },
  { id: 'rose', label: 'Carmesí', hex: '#e11d48', bgLight: '#fff1f2', textLight: '#be123c' },
  { id: 'teal', label: 'Turquesa', hex: '#0d9488', bgLight: '#f0fdfa', textLight: '#0f766e' },
  { id: 'indigo', label: 'Índigo', hex: '#4f46e5', bgLight: '#eef2ff', textLight: '#4338ca' },
  { id: 'orange', label: 'Naranja', hex: '#ea580c', bgLight: '#fff7ed', textLight: '#c2410c' },
  { id: 'sky', label: 'Cielo', hex: '#0284c7', bgLight: '#f0f9ff', textLight: '#0369a1' },
  { id: 'lime', label: 'Lima', hex: '#65a30d', bgLight: '#f7fee7', textLight: '#4d7c0f' },
  { id: 'pink', label: 'Magenta', hex: '#db2777', bgLight: '#fdf2f8', textLight: '#be185d' },
  { id: 'slate', label: 'Grafito', hex: '#475569', bgLight: '#f8fafc', textLight: '#334155' },
] as const;

export type InstitutionColorId = (typeof INSTITUTION_COLORS)[number]['id'];

const VALID_IDS = new Set<string>(INSTITUTION_COLORS.map((c) => c.id));

export function normalizeInstitutionColor(value: unknown): InstitutionColorId {
  if (typeof value === 'string' && VALID_IDS.has(value)) {
    return value as InstitutionColorId;
  }
  return 'blue';
}

export function getInstitutionColorMeta(color: string | undefined) {
  return INSTITUTION_COLORS.find((c) => c.id === color) ?? INSTITUTION_COLORS[0];
}
