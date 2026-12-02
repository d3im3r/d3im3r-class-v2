'use client';

import { useState } from 'react';
import {
  BookOpen,
  GraduationCap,
  HelpCircle,
  KeyRound,
  Layers,
  Presentation,
  ShieldCheck,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import type { Role } from '@/features/auth/types';
import { cn } from '@/lib/utils';

export type HelpContext = 'workspace' | 'reader' | 'instructor' | 'tools';

interface HelpItem {
  title: string;
  description: string;
}

const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrador',
  teacher: 'Docente',
  student: 'Estudiante',
};

const HELP_SECTIONS: Record<
  Role,
  {
    id: string;
    label: string;
    icon: typeof BookOpen;
    items: HelpItem[];
  }[]
> = {
  student: [
    {
      id: 'workspace',
      label: 'Catálogo',
      icon: BookOpen,
      items: [
        {
          title: 'Inscribirte con código de cohorte',
          description:
            'Usa el botón "Inscribirme con código" en la barra lateral para unirte a una asignatura o grupo mediante el código compartido por tu docente.',
        },
        {
          title: 'Seguir tu progreso',
          description:
            'Marca cada sección o diapositiva leída dentro de una clase. Tu avance se guarda automáticamente y puedes revisarlo en "Mi progreso".',
        },
        {
          title: 'Temas y lectura cómoda',
          description:
            'Cambia entre modo claro/oscuro y elige cualquiera de las 8 paletas de color desde el selector superior.',
        },
      ],
    },
    {
      id: 'reader',
      label: 'Lector',
      icon: Presentation,
      items: [
        {
          title: 'Lectura continua y recursos de apoyo',
          description:
            'Navega por el índice lateral para saltar entre secciones, haz clic en diagramas TikZ para ampliarlos y consulta los recursos habilitados por tu docente.',
        },
        {
          title: 'Fórmulas y fragmentos de código',
          description:
            'Copia fragmentos de código con un clic y revisa bloques semánticos (definición, teorema, ejemplo, práctica y advertencia).',
        },
      ],
    },
  ],
  teacher: [
    {
      id: 'workspace',
      label: 'Campus y Clases',
      icon: BookOpen,
      items: [
        {
          title: 'Importación Beamer LaTeX y TikZ',
          description:
            'Desde Gestión docente puedes subir archivos .tex Beamer, revisar diagnósticos automáticos de compilación y controlar el flujo Borrador → Revisión → Publicado.',
        },
        {
          title: 'Modo presentación en vivo',
          description:
            'Abre cualquier clase y lanza el proyector a pantalla completa usando las flechas, Espacio, Inicio/Fin o el selector de salto directo.',
        },
      ],
    },
    {
      id: 'instructor',
      label: 'Studio y Cohortes',
      icon: GraduationCap,
      items: [
        {
          title: 'Liberación progresiva (Drip Scheduler)',
          description:
            'En /instructor crea cohortes independientes por asignatura y programa fechas de publicación por clase sin duplicar el contenido maestro.',
        },
        {
          title: 'Atajos del Studio',
          description:
            'Usa Ctrl+[ y Ctrl+] para contraer o expandir los paneles laterales y enfocarte en el contenido o los recursos de apoyo.',
        },
      ],
    },
    {
      id: 'tools',
      label: 'Herramientas',
      icon: Wrench,
      items: [
        {
          title: 'Dinámicas de aula en vivo',
          description:
            'Abre el Centro de Herramientas para usar la Ruleta de Participación y el Generador de Grupos conectados directamente a los estudiantes de tus cohortes.',
        },
        {
          title: 'Laboratorios Python y Web',
          description:
            'Ejecuta código interactivo en clase o exporta resultados de dinámicas a Excel (.xlsx) con un clic.',
        },
      ],
    },
  ],
  admin: [
    {
      id: 'workspace',
      label: 'Administración',
      icon: ShieldCheck,
      items: [
        {
          title: 'Gobernanza multinivel',
          description:
            'Administra instituciones, logos, asignaturas, docentes y matrículas masivas desde planillas Excel preservando identificaciones y ceros iniciales.',
        },
        {
          title: 'Control de acceso y enlaces /join',
          description:
            'Genera enlaces de inscripción por materia o grupo, aprueba solicitudes en lote y gestiona permisos o bloqueos con efecto inmediato.',
        },
      ],
    },
    {
      id: 'instructor',
      label: 'Studio y Cohortes',
      icon: Layers,
      items: [
        {
          title: 'Diseñador Curricular (/instructor)',
          description:
            'Organiza el currículo en vista de tres columnas, gestiona recursos de apoyo y programa liberaciones por cohorte.',
        },
      ],
    },
    {
      id: 'tools',
      label: 'Herramientas',
      icon: Sparkles,
      items: [
        {
          title: 'Centro de Herramientas Pedagógicas',
          description:
            'Accede a la Ruleta de Participación, Generador de Grupos con exportación Excel y laboratorios interactivos Python/Web.',
        },
      ],
    },
  ],
};

export function RoleHelpButton({
  role,
  context = 'workspace',
  className,
}: {
  role: Role;
  context?: HelpContext;
  className?: string;
}) {
  const [open, setOpen] = useState(false);
  const sections = HELP_SECTIONS[role] ?? HELP_SECTIONS.student;
  const defaultTab = sections.some((s) => s.id === context) ? context : sections[0].id;

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => setOpen(true)}
            aria-label="¿Qué puedo hacer acá? Guía rápida"
            className={cn(
              'h-8 w-8 shrink-0 rounded-lg text-muted-foreground hover:bg-accent hover:text-foreground',
              className
            )}
          >
            <HelpCircle className="h-4 w-4" />
            <span className="sr-only">Guía rápida</span>
          </Button>
        </TooltipTrigger>
        <TooltipContent>
          <p>¿Qué puedo hacer acá?</p>
        </TooltipContent>
      </Tooltip>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-xl">
          <DialogHeader>
            <div className="flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
                <KeyRound className="h-4 w-4" />
              </div>
              <DialogTitle>Guía rápida de Aula</DialogTitle>
              <Badge variant="outline" className="ml-auto mr-7 text-[11px]">
                Rol: {ROLE_LABELS[role]}
              </Badge>
            </div>
            <DialogDescription>
              Resumen de acciones disponibles para tu perfil en esta sección.
            </DialogDescription>
          </DialogHeader>

          <Tabs defaultValue={defaultTab} className="mt-2">
            <TabsList className="w-full">
              {sections.map((section) => {
                const Icon = section.icon;
                return (
                  <TabsTrigger key={section.id} value={section.id} className="text-xs">
                    <Icon className="h-3.5 w-3.5" />
                    <span>{section.label}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>

            {sections.map((section) => (
              <TabsContent key={section.id} value={section.id} className="mt-4 space-y-3">
                {section.items.map((item) => (
                  <div
                    key={item.title}
                    className="rounded-xl border border-border bg-card/70 p-3.5 text-left"
                  >
                    <h4 className="text-sm font-semibold text-foreground">{item.title}</h4>
                    <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                      {item.description}
                    </p>
                  </div>
                ))}
              </TabsContent>
            ))}
          </Tabs>
        </DialogContent>
      </Dialog>
    </>
  );
}
