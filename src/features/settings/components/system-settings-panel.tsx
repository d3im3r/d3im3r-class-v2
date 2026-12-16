'use client';

import { useEffect, useState } from 'react';
import { Save, ShieldCheck, Sliders, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Skeleton } from '@/components/ui/skeleton';
import { palettes, type Palette } from '@/features/theme/catalog';
import type { SystemSettings, ThemeModePreference } from '../server/settings';

export function SystemSettingsPanel() {
  const [settings, setSettings] = useState<SystemSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadError(null);
    fetch('/api/settings', { cache: 'no-store' })
      .then(async (res) => {
        if (!res.ok) {
          const err = await res.json().catch(() => ({}));
          throw new Error(err?.error || 'No se pudo cargar la configuración del sistema.');
        }
        return (await res.json()) as SystemSettings;
      })
      .then((data) => {
        if (!cancelled) setSettings(data);
      })
      .catch((err) => {
        if (!cancelled) {
          const msg =
            err instanceof Error ? err.message : 'No se pudo cargar la configuración del sistema.';
          setLoadError(msg);
          toast.error(msg);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    const sanitized: SystemSettings = {
      ...settings,
      rateLimitUserPerMin: Math.max(20, Math.min(2000, settings.rateLimitUserPerMin || 120)),
      rateLimitAuthPerMin: Math.max(3, Math.min(200, settings.rateLimitAuthPerMin || 10)),
    };
    setSaving(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(sanitized),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Error guardando configuración');
      setSettings(data as SystemSettings);
      toast.success('Configuración global guardada y aplicada.');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Error al guardar configuración.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
        <Skeleton className="h-32 w-full rounded-2xl" />
        <Skeleton className="h-64 w-full rounded-2xl" />
      </div>
    );
  }

  if (loadError || !settings) {
    return (
      <div className="mx-auto max-w-4xl p-4 sm:p-6">
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="py-6 text-sm text-destructive">
            {loadError || 'No se pudo cargar la configuración del sistema.'}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <form onSubmit={handleSave} className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-primary/25 bg-primary/5 p-5">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
            <Sliders className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-foreground sm:text-xl">
              Configuración Institucional
            </h1>
            <p className="text-xs text-muted-foreground">
              Parámetros globales de apariencia, privacidad (Ley 1581) y seguridad perimetral.
            </p>
          </div>
        </div>

        <Button type="submit" disabled={saving} className="rounded-xl">
          <Save className="h-4 w-4" />
          {saving ? 'Guardando…' : 'Guardar cambios'}
        </Button>
      </div>

      {/* Identidad y Temas */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <Sparkles className="h-4 w-4 text-primary" />
            Identidad y Apariencia por Defecto
          </CardTitle>
          <CardDescription>
            Define el nombre visible y las preferencias visuales sugeridas para nuevos usuarios.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="settings-title">Título del campus</Label>
            <Input
              id="settings-title"
              value={settings.siteTitle}
              onChange={(e) => setSettings({ ...settings, siteTitle: e.target.value })}
              maxLength={120}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="settings-tagline">Subtítulo institucional</Label>
            <Input
              id="settings-tagline"
              value={settings.institutionTagline}
              onChange={(e) => setSettings({ ...settings, institutionTagline: e.target.value })}
              maxLength={200}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="settings-palette">Paleta predeterminada</Label>
            <select
              id="settings-palette"
              value={settings.defaultPalette}
              onChange={(e) =>
                setSettings({ ...settings, defaultPalette: e.target.value as Palette })
              }
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
            >
              {palettes.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.label}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="settings-mode">Modo de color inicial</Label>
            <select
              id="settings-mode"
              value={settings.defaultThemeMode}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  defaultThemeMode: e.target.value as ThemeModePreference,
                })
              }
              className="h-9 w-full rounded-md border border-border bg-background px-3 text-sm text-foreground"
            >
              <option value="system">Seguir sistema</option>
              <option value="light">Claro</option>
              <option value="dark">Oscuro</option>
            </select>
          </div>
        </CardContent>
      </Card>

      {/* Privacidad y Seguridad */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <ShieldCheck className="h-4 w-4 text-primary" />
            Privacidad y Protección de Aula (Rate Limiting)
          </CardTitle>
          <CardDescription>
            Controla el aviso obligatorio de tratamiento de datos y los umbrales del perímetro de
            seguridad.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/30 p-4">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Exigir autorización de tratamiento de datos (Ley 1581)
              </p>
              <p className="text-xs text-muted-foreground">
                Muestra un modal obligatorio en el primer ingreso para registrar el consentimiento
                del usuario y completar datos básicos de perfil.
              </p>
            </div>
            <Switch
              checked={settings.requireDataConsent}
              onCheckedChange={(checked) =>
                setSettings({ ...settings, requireDataConsent: checked })
              }
              aria-label="Exigir autorización de tratamiento de datos"
            />
          </div>

          <div className="flex items-center justify-between gap-4 rounded-xl border border-border bg-muted/30 p-4">
            <div className="space-y-0.5">
              <p className="text-sm font-semibold text-foreground">
                Rate Limiting inteligente (Cuenta + IP)
              </p>
              <p className="text-xs text-muted-foreground">
                Protege contra fuerza bruta sin bloquear grupos enteros conectados bajo el mismo
                WiFi/NAT institucional.
              </p>
            </div>
            <Switch
              checked={settings.rateLimitEnabled}
              onCheckedChange={(checked) => setSettings({ ...settings, rateLimitEnabled: checked })}
              aria-label="Activar rate limiting"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="settings-user-rpm">Peticiones API por minuto (usuario)</Label>
              <Input
                id="settings-user-rpm"
                type="number"
                min={20}
                max={2000}
                disabled={!settings.rateLimitEnabled}
                value={settings.rateLimitUserPerMin || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setSettings({
                    ...settings,
                    rateLimitUserPerMin: val === '' ? 0 : Number(val),
                  });
                }}
                onBlur={() =>
                  setSettings((prev) =>
                    prev
                      ? {
                          ...prev,
                          rateLimitUserPerMin: Math.max(
                            20,
                            Math.min(2000, prev.rateLimitUserPerMin || 120)
                          ),
                        }
                      : prev
                  )
                }
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="settings-auth-rpm">Intentos de login por minuto (Cuenta + IP)</Label>
              <Input
                id="settings-auth-rpm"
                type="number"
                min={3}
                max={200}
                disabled={!settings.rateLimitEnabled}
                value={settings.rateLimitAuthPerMin || ''}
                onChange={(e) => {
                  const val = e.target.value;
                  setSettings({
                    ...settings,
                    rateLimitAuthPerMin: val === '' ? 0 : Number(val),
                  });
                }}
                onBlur={() =>
                  setSettings((prev) =>
                    prev
                      ? {
                          ...prev,
                          rateLimitAuthPerMin: Math.max(
                            3,
                            Math.min(200, prev.rateLimitAuthPerMin || 10)
                          ),
                        }
                      : prev
                  )
                }
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </form>
  );
}
