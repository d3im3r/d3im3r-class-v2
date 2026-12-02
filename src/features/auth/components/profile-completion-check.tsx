'use client';

import { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import type { ProfileStatusResponse } from '../server/profile';

export function ProfileCompletionCheck() {
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [documentId, setDocumentId] = useState('');
  const [phone, setPhone] = useState('');
  const [consent, setConsent] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/api/profile', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: ProfileStatusResponse | null) => {
        if (cancelled || !data) return;
        setDocumentId(data.profile.documentId ?? '');
        setPhone(data.profile.phone ?? '');
        setConsent(Boolean(data.profile.dataConsent));
        if (data.needsOnboarding) {
          setOpen(true);
        }
      })
      .catch(() => {
        // Degradar silenciosamente si no está autenticado o falla la consulta
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSave = async () => {
    if (!consent) {
      toast.error('Debes aceptar la autorización de tratamiento de datos para continuar.');
      return;
    }

    setSaving(true);
    try {
      const res = await fetch('/api/profile', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          documentId: documentId.trim() || null,
          phone: phone.trim() || null,
          dataConsent: true,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || 'Error guardando consentimiento');

      toast.success('Autorización registrada correctamente.');
      setOpen(false);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo guardar tu perfil.');
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <Dialog open={open} onOpenChange={() => {}}>
      <DialogContent
        showCloseButton={false}
        className="max-h-[90vh] overflow-y-auto sm:max-w-xl"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <div className="flex items-center gap-2">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <DialogTitle>Autorización de Tratamiento de Datos</DialogTitle>
          </div>
          <DialogDescription>
            Antes de continuar, completa tus datos de contacto opcionales y confirma el aviso de
            privacidad institucional.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 py-2 text-sm">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="profile-document">Documento de identidad (opcional)</Label>
              <Input
                id="profile-document"
                value={documentId}
                onChange={(e) => setDocumentId(e.target.value)}
                placeholder="Ej. 1020304050"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="profile-phone">Teléfono de contacto (opcional)</Label>
              <Input
                id="profile-phone"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Ej. 300 000 0000"
              />
            </div>
          </div>

          <div className="space-y-2 rounded-xl border border-border bg-muted/40 p-4 text-xs leading-relaxed text-muted-foreground">
            <p className="font-semibold text-foreground">Aviso de Privacidad · Ley 1581 de 2012</p>
            <p>
              Tus datos personales (nombre, usuario/correo, documento y registro de avance
              académico) serán tratados exclusivamente con fines pedagógicos, seguimiento de lectura
              y gestión de cohortes dentro de la plataforma <strong>Aula</strong>.
            </p>
            <p>
              Como titular de la información puedes conocer, actualizar o rectificar tus datos ante
              el docente o administrador institucional.
            </p>
          </div>

          <div className="flex items-start gap-3 rounded-xl border-2 border-primary/25 bg-primary/5 p-3.5">
            <Checkbox
              id="aula-data-consent"
              checked={consent}
              onCheckedChange={(checked) => setConsent(checked === true)}
              className="mt-0.5"
            />
            <label
              htmlFor="aula-data-consent"
              className="cursor-pointer select-none text-xs leading-snug font-medium text-foreground"
            >
              Autorizo de manera previa, expresa e informada el tratamiento de mis datos personales
              con fines académicos en la plataforma Aula.
            </label>
          </div>
        </div>

        <DialogFooter>
          <Button onClick={handleSave} disabled={saving || !consent} className="w-full sm:w-auto">
            {saving ? 'Guardando…' : 'Aceptar y continuar'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
