'use client';

import * as React from 'react';
import { CheckCircle2 } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface ProgressTrackerCardProps {
  title: string;
  subtitle?: string;
  progressPercentage: number;
  completedCount: number;
  totalCount: number;
  completedLabel?: string;
  pendingLabel?: string;
  className?: string;
}

export function ProgressTrackerCard({
  title,
  subtitle,
  progressPercentage,
  completedCount,
  totalCount,
  completedLabel = 'completadas',
  pendingLabel = 'pendientes',
  className,
}: ProgressTrackerCardProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(progressPercentage)));
  const pending = Math.max(0, totalCount - completedCount);

  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-2xl border border-border bg-card p-5 text-card-foreground shadow-sm transition-shadow duration-200 hover:shadow-md',
        className
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h4 className="truncate text-base font-bold tracking-tight text-foreground">{title}</h4>
          {subtitle && <p className="mt-0.5 text-xs text-muted-foreground">{subtitle}</p>}
        </div>
        <span className="shrink-0 text-xl font-black tracking-tight text-primary">{clamped}%</span>
      </div>

      <div className="mt-4 h-2.5 w-full overflow-hidden rounded-full bg-muted p-0.5">
        <div
          className="h-full rounded-full bg-primary transition-[width] duration-500 ease-out"
          style={{ width: `${clamped}%` }}
        />
      </div>

      <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
        <span className="flex items-center gap-1.5 font-medium">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
          <span>
            {completedCount} de {totalCount} {completedLabel}
          </span>
        </span>
        <span className="font-semibold text-foreground">
          {pending} {pendingLabel}
        </span>
      </div>
    </div>
  );
}
