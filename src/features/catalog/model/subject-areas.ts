export const SUBJECT_AREAS = [
  {
    id: 'code',
    label: 'Programación y desarrollo web',
    badge: 'DESARROLLO WEB',
    caption: '{ display: flex; }',
    accent: '#2563eb',
    softBg: 'rgba(37, 99, 235, 0.14)',
  },
  {
    id: 'robot',
    label: 'Ingeniería y robótica',
    badge: 'INGENIERÍA Y ROBÓTICA',
    caption: 'NODO → TÓPICO → MENSAJE',
    accent: '#0f766e',
    softBg: 'rgba(15, 118, 110, 0.14)',
  },
  {
    id: 'ai',
    label: 'Inteligencia artificial y datos',
    badge: 'IA Y CIENCIA DE DATOS',
    caption: 'MODELO · TENSOR · PREDICCIÓN',
    accent: '#7c3aed',
    softBg: 'rgba(124, 58, 237, 0.14)',
  },
  {
    id: 'database',
    label: 'Bases de datos y sistemas',
    badge: 'BASES DE DATOS',
    caption: 'SELECT * FROM CAMPUS',
    accent: '#0284c7',
    softBg: 'rgba(2, 132, 199, 0.14)',
  },
  {
    id: 'network',
    label: 'Redes y ciberseguridad',
    badge: 'REDES Y SEGURIDAD',
    caption: 'TLS · ZERO TRUST · DNS',
    accent: '#059669',
    softBg: 'rgba(5, 150, 105, 0.14)',
  },
  {
    id: 'electronics',
    label: 'Electrónica y hardware',
    badge: 'ELECTRÓNICA',
    caption: 'VCC · PWM · MICROCONTROLADOR',
    accent: '#0d9488',
    softBg: 'rgba(13, 148, 136, 0.14)',
  },
  {
    id: 'math',
    label: 'Matemáticas y estadística',
    badge: 'MATEMÁTICAS',
    caption: '∑ f(x) dx = ∫ L',
    accent: '#4f46e5',
    softBg: 'rgba(79, 70, 229, 0.14)',
  },
  {
    id: 'physics',
    label: 'Física y mecánica',
    badge: 'FÍSICA Y MECÁNICA',
    caption: 'F = m · a  |  ΔE = 0',
    accent: '#1d4ed8',
    softBg: 'rgba(29, 78, 216, 0.14)',
  },
  {
    id: 'science',
    label: 'Química y ciencias naturales',
    badge: 'CIENCIAS Y QUÍMICA',
    caption: 'H₂O · REACCIÓN · MOL',
    accent: '#65a30d',
    softBg: 'rgba(101, 163, 13, 0.14)',
  },
  {
    id: 'design',
    label: 'Diseño, arte y multimedia',
    badge: 'DISEÑO Y MULTIMEDIA',
    caption: 'UX · COLOR · COMPOSICIÓN',
    accent: '#db2777',
    softBg: 'rgba(219, 39, 119, 0.14)',
  },
  {
    id: 'business',
    label: 'Administración y finanzas',
    badge: 'GESTIÓN Y FINANZAS',
    caption: 'KPI · ESTRATEGIA · ROI',
    accent: '#d97706',
    softBg: 'rgba(217, 119, 6, 0.14)',
  },
  {
    id: 'languages',
    label: 'Idiomas y comunicación',
    badge: 'IDIOMAS Y COMUNICACIÓN',
    caption: 'SPEAKING · GRAMMAR · TEXTO',
    accent: '#ea580c',
    softBg: 'rgba(234, 88, 12, 0.14)',
  },
  {
    id: 'humanities',
    label: 'Humanidades y derecho',
    badge: 'HUMANIDADES',
    caption: 'ÉTICA · HISTORIA · ARGUMENTO',
    accent: '#475569',
    softBg: 'rgba(71, 85, 105, 0.16)',
  },
  {
    id: 'health',
    label: 'Salud y deporte',
    badge: 'SALUD Y DEPORTE',
    caption: 'ANATOMÍA · BIENESTAR · BPM',
    accent: '#e11d48',
    softBg: 'rgba(225, 29, 72, 0.14)',
  },
] as const;

export type SubjectAreaId = (typeof SUBJECT_AREAS)[number]['id'];

const VALID_AREA_IDS = new Set<string>(SUBJECT_AREAS.map((a) => a.id));

export function normalizeSubjectArea(value: unknown): SubjectAreaId {
  if (typeof value === 'string' && VALID_AREA_IDS.has(value)) {
    return value as SubjectAreaId;
  }
  return 'code';
}

export function getSubjectAreaMeta(area: string | undefined) {
  return SUBJECT_AREAS.find((a) => a.id === area) ?? SUBJECT_AREAS[0];
}
