import { Code2, Dices, Shuffle, Terminal, type LucideIcon } from 'lucide-react';
import type { Role } from '@/features/auth/types';

export type ToolCategory = 'Dinámicas' | 'Pedagógica' | 'Laboratorio';

export type ToolId = 'roulette' | 'group-generator' | 'python-lab' | 'web-lab';

export interface ToolDefinition {
  id: ToolId;
  title: string;
  shortTitle: string;
  description: string;
  category: ToolCategory;
  status: 'available' | 'coming-soon';
  isAutonomous: boolean;
  version: string;
  icon: LucideIcon;
  badgeClass: string;
  features: string[];
  allowedRoles: Role[];
}

export const TOOLS_REGISTRY: ToolDefinition[] = [
  {
    id: 'roulette',
    title: 'Ruleta de Participación y Notas',
    shortTitle: 'Ruleta de Aula',
    description:
      'Selecciona estudiantes al azar de tus asignaturas o cohortes para preguntas diagnósticas, exposiciones y participación en vivo con sonido retro, confeti y registro rápido de notas.',
    category: 'Dinámicas',
    status: 'available',
    isAutonomous: true,
    version: 'v1.0',
    icon: Dices,
    badgeClass: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    features: [
      'Conectada a estudiantes reales de tus materias y cohortes (o lista rápida manual)',
      'Animación física suave con sonido Web Audio API y lluvia de confeti',
      'Retiro temporal y reincorporación no destructiva conservando historial',
      'Asignación rápida de calificación (0.0 – 5.0) y exportación a Excel (.xlsx)',
    ],
    allowedRoles: ['admin', 'teacher'],
  },
  {
    id: 'group-generator',
    title: 'Generador de Grupos de Trabajo',
    shortTitle: 'Grupos de Trabajo',
    description:
      'Distribuye automáticamente a los estudiantes en equipos equilibrados por cantidad de grupos o integrantes, ajusta manualmente arrastrando y soltando y exporta el acta a Excel o JSON.',
    category: 'Pedagógica',
    status: 'available',
    isAutonomous: true,
    version: 'v1.0',
    icon: Shuffle,
    badgeClass: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    features: [
      'Reparto aleatorio balanceado por número de equipos o tamaño por equipo',
      'Reorganización manual con Drag & Drop y traslado accesible desde menú',
      'Edición de nombres de equipos y guardado/carga de proyectos en JSON',
      'Exportación corporativa multihoja a Excel (.xlsx)',
    ],
    allowedRoles: ['admin', 'teacher'],
  },
  {
    id: 'python-lab',
    title: 'Laboratorio Python Interactivo',
    shortTitle: 'Entorno Python',
    description:
      'Editor CodeMirror 6 con ejecución Python en el navegador para demostraciones de cálculo numérico, algoritmos y robótica en clase.',
    category: 'Laboratorio',
    status: 'available',
    isAutonomous: true,
    version: 'v2.0',
    icon: Terminal,
    badgeClass: 'border-blue-500/30 bg-blue-500/10 text-blue-700 dark:text-blue-300',
    features: [
      'Resaltado de sintaxis y edición ligera bajo demanda',
      'Ejecución directa de scripts Python sin backend externo',
      'Plantillas listas para clase en vivo',
    ],
    allowedRoles: ['admin', 'teacher'],
  },
  {
    id: 'web-lab',
    title: 'Laboratorio Web (JS / HTML / CSS)',
    shortTitle: 'Entorno Web',
    description:
      'Entorno práctico de desarrollo front-end para probar maquetación, Flexbox y scripts JavaScript durante tus sesiones.',
    category: 'Laboratorio',
    status: 'available',
    isAutonomous: true,
    version: 'v2.0',
    icon: Code2,
    badgeClass: 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300',
    features: [
      'Edición en vivo de HTML, CSS y JavaScript',
      'Previsualización rápida para talleres de desarrollo web',
      'Modo pantalla completa para proyector de aula',
    ],
    allowedRoles: ['admin', 'teacher'],
  },
];

export function getToolsForRole(role: Role): ToolDefinition[] {
  return TOOLS_REGISTRY.filter(
    (tool) => tool.status === 'available' && tool.allowedRoles.includes(role)
  );
}
