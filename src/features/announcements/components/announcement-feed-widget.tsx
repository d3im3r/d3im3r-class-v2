'use client';

import { useEffect, useState } from 'react';
import {
  Calendar,
  Check,
  ChevronLeft,
  ChevronRight,
  Megaphone,
  Pin,
  Share2,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { formatColombianDateTime } from '@/lib/date-utils';
import { useAppRefresh } from '@/lib/app-refresh';
import type { AnnouncementCategory, AnnouncementItem } from '../server/announcements';

const CATEGORY_STYLES: Record<AnnouncementCategory, string> = {
  Urgente: 'border-destructive/30 bg-destructive/10 text-destructive',
  Académico: 'border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300',
  Eventos: 'border-violet-500/30 bg-violet-500/10 text-violet-700 dark:text-violet-300',
  General: 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
};

export function AnnouncementFeedWidget({ className = '' }: { className?: string }) {
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [copied, setCopied] = useState(false);

  const loadAnnouncements = async () => {
    try {
      const res = await fetch('/api/announcements', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as { announcements?: AnnouncementItem[] };
      const list = data.announcements ?? [];
      setAnnouncements(list);

      if (typeof window !== 'undefined' && list.length > 0) {
        const idFromUrl = new URLSearchParams(window.location.search).get('announcementId');
        if (idFromUrl) {
          const idx = list.findIndex((a) => a.id === idFromUrl);
          if (idx !== -1) setSelectedIndex(idx);
        } else {
          setSelectedIndex((prev) => (prev >= list.length ? 0 : prev));
        }
      }
    } catch {
      // Silencioso si no hay anuncios o sin red
    }
  };

  useEffect(() => {
    void loadAnnouncements();
  }, []);

  useAppRefresh(loadAnnouncements);

  if (announcements.length === 0) return null;

  const current = announcements[selectedIndex] ?? announcements[0];
  const categoryClass = CATEGORY_STYLES[current.category] ?? CATEGORY_STYLES.General;

  const handlePrev = () => {
    setSelectedIndex((prev) => (prev > 0 ? prev - 1 : announcements.length - 1));
  };

  const handleNext = () => {
    setSelectedIndex((prev) => (prev < announcements.length - 1 ? prev + 1 : 0));
  };

  const handleCopyLink = () => {
    if (typeof window === 'undefined') return;
    const url = `${window.location.origin}/?announcementId=${current.id}`;
    void navigator.clipboard.writeText(url);
    setCopied(true);
    toast.success('Enlace del comunicado copiado.');
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <Card className={`gap-3 overflow-hidden border-primary/25 py-4 ${className}`}>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 space-y-0 px-5 pb-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg border border-primary/25 bg-primary/10 text-primary">
            <Megaphone className="h-3.5 w-3.5" />
          </div>
          <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
            Comunicados
          </span>
          <Badge variant="outline" className={categoryClass}>
            {current.category}
          </Badge>
          {current.pinned && (
            <Badge variant="outline" className="gap-1 border-primary/30 bg-primary/10 text-primary">
              <Pin className="h-3 w-3" />
              Fijado
            </Badge>
          )}
          {current.subjectName && (
            <Badge variant="outline" className="text-[11px]">
              {current.subjectName}
              {current.groupName ? ` · ${current.groupName}` : ''}
            </Badge>
          )}
        </div>

        <div className="flex items-center gap-1">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={handleCopyLink}
            className="h-7 w-7"
            title="Copiar enlace directo"
          >
            {copied ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Share2 className="h-3.5 w-3.5" />
            )}
          </Button>
          {announcements.length > 1 && (
            <>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handlePrev}
                className="h-7 w-7"
                aria-label="Anuncio anterior"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="px-1 font-mono text-[11px] text-muted-foreground">
                {selectedIndex + 1}/{announcements.length}
              </span>
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={handleNext}
                className="h-7 w-7"
                aria-label="Anuncio siguiente"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </>
          )}
        </div>
      </CardHeader>

      <CardContent className="space-y-2 px-5">
        <h3 className="text-base font-bold text-foreground">{current.title}</h3>
        <div className="whitespace-pre-wrap text-xs leading-relaxed text-muted-foreground sm:text-sm">
          {current.content}
        </div>
        <div className="flex flex-wrap items-center gap-4 pt-2 text-[11px] text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <User className="h-3 w-3" />
            {current.authorName}
          </span>
          <span className="inline-flex items-center gap-1">
            <Calendar className="h-3 w-3" />
            {formatColombianDateTime(current.createdAt)}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
