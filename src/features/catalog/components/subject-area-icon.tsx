'use client';

import type { LucideIcon } from 'lucide-react';
import {
  Atom,
  BrainCircuit,
  Briefcase,
  Code2,
  Cpu,
  Database,
  FlaskConical,
  HeartPulse,
  Languages,
  Palette,
  Scale,
  ShieldCheck,
  Sigma,
  Workflow,
} from 'lucide-react';
import {
  getSubjectAreaMeta,
  normalizeSubjectArea,
  type SubjectAreaId,
} from '@/features/catalog/model/subject-areas';

const AREA_ICONS: Record<SubjectAreaId, LucideIcon> = {
  code: Code2,
  robot: Workflow,
  ai: BrainCircuit,
  database: Database,
  network: ShieldCheck,
  electronics: Cpu,
  math: Sigma,
  physics: Atom,
  science: FlaskConical,
  design: Palette,
  business: Briefcase,
  languages: Languages,
  humanities: Scale,
  health: HeartPulse,
};

export function SubjectAreaIcon({
  area,
  size = 18,
  strokeWidth = 1.8,
  className,
}: {
  area?: string;
  size?: number;
  strokeWidth?: number;
  className?: string;
}) {
  const Icon = AREA_ICONS[normalizeSubjectArea(area)];
  return <Icon size={size} strokeWidth={strokeWidth} className={className} />;
}

export function SubjectAreaIllustration({ area }: { area?: string }) {
  const id = normalizeSubjectArea(area);
  const meta = getSubjectAreaMeta(id);

  if (id === 'robot') {
    return (
      <div className="robot-illustration">
        <div className="orbit orbit-one" />
        <div className="orbit orbit-two" />
        <div className="node node-one" />
        <div className="node node-two" />
        <div className="node node-three" />
        <Workflow size={68} strokeWidth={1.1} />
        <span>{meta.caption}</span>
      </div>
    );
  }

  if (id === 'code') {
    return (
      <div className="web-illustration">
        <div className="mini-browser">
          <div className="browser-dots">
            <i />
            <i />
            <i />
          </div>
          <div className="mini-layout">
            <div />
            <div />
            <div />
          </div>
          <div className="mini-lines">
            <i />
            <i />
          </div>
        </div>
        <span>{meta.caption}</span>
      </div>
    );
  }

  return (
    <div
      className="subject-area-illustration"
      style={{ '--area-accent': meta.accent, '--area-soft': meta.softBg } as React.CSSProperties}
    >
      <div className="subject-area-ring ring-outer" />
      <div className="subject-area-ring ring-inner" />
      <div className="subject-area-badge">
        <SubjectAreaIcon area={id} size={46} strokeWidth={1.35} />
      </div>
      <span className="subject-area-caption">{meta.caption}</span>
    </div>
  );
}
