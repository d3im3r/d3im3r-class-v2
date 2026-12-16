'use client';

import { useEffect, useMemo, useState } from 'react';
import { Megaphone, Pin, PinOff, Plus, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { formatColombianDateTime } from '@/lib/date-utils';
import type { Role } from '@/features/auth/types';
import type { Subject, SubjectGroup } from '@/features/catalog/model/types';
import type { AnnouncementCategory, AnnouncementItem } from '../server/announcements';

const CATEGORIES: AnnouncementCategory[] = ['General', 'Académico', 'Urgente', 'Eventos'];

export interface AnnouncementManagerProps {
  role: Role;
  subjects: Subject[];
  groups?: SubjectGroup[];
  initialSubjectId?: string;
}

export function AnnouncementManager({
  role,
  subjects,
  groups = [],
  initialSubjectId,
}: AnnouncementManagerProps) {
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [category, setCategory] = useState<AnnouncementCategory>('Académico');
  const [subjectId, setSubjectId] = useState<string>(
    role === 'admin' ? initialSubjectId || 'global' : initialSubjectId || subjects[0]?.id || ''
  );
  const [groupId, setGroupId] = useState<string>('all');
  const [pinned, setPinned] = useState(false);

  useEffect(() => {
    if (initialSubjectId) {
      setSubjectId(initialSubjectId);
      setGroupId('all');
    }
  }, [initialSubjectId]);

  const load = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/announcements', { cache: 'no-store' });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { announcements?: AnnouncementItem[] };
      setAnnouncements(data.announcements ?? []);
    } catch {
      toast.error('No se pudieron cargar los anuncios.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const availableGroups = useMemo(
    () =>
      subjectId && subjectId !== 'global' ? groups.filter((g) => g.subjectId === subjectId) : [],
    [groups, subjectId]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !content.trim()) {
      toast.error('Completa el título y el contenido del comunicado.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/announcements', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          category,
          subjectId: subjectId || 'global',
          groupId: subjectId === 'global' ? 'all' : groupId,
          pinned,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Error publicando anuncio');

      setTitle('');
      setContent('');
      setPinned(false);
      toast.success('Comunicado publicado.');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo publicar el anuncio.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePin = async (item: AnnouncementItem) => {
    try {
      const res = await fetch('/api/announcements', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id, pinned: !item.pinned }),
      });
      if (!res.ok) throw new Error();
      toast.success(item.pinned ? 'Anuncio desfijado.' : 'Anuncio fijado en la parte superior.');
      await load();
    } catch {
      toast.error('No se pudo actualizar el estado del anuncio.');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/announcements?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
      });
      if (!res.ok) throw new Error();
      toast.success('Comunicado eliminado.');
      setAnnouncements((prev) => prev.filter((a) => a.id !== id));
    } catch {
      toast.error('No se pudo eliminar el anuncio.');
    }
  };

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-4 sm:p-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Megaphone className="h-4 w-4 text-primary" />
            Publicar nuevo comunicado
          </CardTitle>
          <CardDescription>
            Dirige avisos a toda la institución, a una asignatura o exclusivamente a una cohorte.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="ann-title">Título</Label>
                <Input
                  id="ann-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Ej. Taller práctico habilitado para esta semana"
                  maxLength={160}
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ann-category">Categoría</Label>
                <select
                  id="ann-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as AnnouncementCategory)}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                >
                  {CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="ann-subject">Alcance de asignatura</Label>
                <select
                  id="ann-subject"
                  value={subjectId}
                  onChange={(e) => {
                    setSubjectId(e.target.value);
                    setGroupId('all');
                  }}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
                >
                  {role === 'admin' && <option value="global">Global (toda la plataforma)</option>}
                  {subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.code})
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="ann-group">Cohorte destino (opcional)</Label>
                <select
                  id="ann-group"
                  value={groupId}
                  disabled={subjectId === 'global' || availableGroups.length === 0}
                  onChange={(e) => setGroupId(e.target.value)}
                  className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground disabled:opacity-50"
                >
                  <option value="all">Toda la asignatura</option>
                  {availableGroups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ann-content">Mensaje</Label>
              <Textarea
                id="ann-content"
                rows={4}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Escribe los detalles del aviso, fechas clave o enlaces…"
                maxLength={4000}
                required
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <label className="flex items-center gap-2 text-xs font-medium text-foreground">
                <Switch checked={pinned} onCheckedChange={setPinned} />
                <span>Fijar al inicio del muro</span>
              </label>

              <Button type="submit" disabled={submitting} className="rounded-xl">
                <Plus className="h-4 w-4" />
                {submitting ? 'Publicando…' : 'Publicar comunicado'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* Listado de anuncios publicados */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Comunicados publicados ({announcements.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {loading ? (
            <div className="space-y-2">
              <Skeleton className="h-20 w-full rounded-xl" />
              <Skeleton className="h-20 w-full rounded-xl" />
            </div>
          ) : announcements.length === 0 ? (
            <p className="py-8 text-center text-xs text-muted-foreground">
              Todavía no hay comunicados publicados.
            </p>
          ) : (
            announcements.map((item) => (
              <div
                key={item.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-muted/25 p-4 sm:flex-row sm:items-start"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge variant="outline" className="text-[10px]">
                      {item.category}
                    </Badge>
                    {item.pinned && (
                      <Badge className="gap-1 text-[10px]">
                        <Pin className="h-2.5 w-2.5" />
                        Fijado
                      </Badge>
                    )}
                    <Badge variant="outline" className="text-[10px]">
                      {item.subjectName
                        ? `${item.subjectName}${item.groupName ? ` · ${item.groupName}` : ''}`
                        : 'Global'}
                    </Badge>
                  </div>
                  <h4 className="text-sm font-bold text-foreground">{item.title}</h4>
                  <p className="whitespace-pre-wrap text-xs text-muted-foreground">
                    {item.content}
                  </p>
                  <p className="text-[11px] text-muted-foreground/80">
                    Por {item.authorName} · {formatColombianDateTime(item.createdAt)}
                  </p>
                </div>

                {(role === 'admin' || item.subjectId !== null) && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 w-8"
                      onClick={() => handleTogglePin(item)}
                      title={item.pinned ? 'Desfijar' : 'Fijar arriba'}
                    >
                      {item.pinned ? (
                        <PinOff className="h-3.5 w-3.5" />
                      ) : (
                        <Pin className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="icon"
                      className="h-8 w-8 text-destructive hover:bg-destructive/10"
                      onClick={() => handleDelete(item.id)}
                      title="Eliminar comunicado"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
