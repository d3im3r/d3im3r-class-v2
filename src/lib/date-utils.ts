/**
 * Utilidades para el manejo consistente de fechas y zonas horarias.
 * Evita el desfase de 1 día entre medianoche UTC (PostgreSQL / ISO)
 * y la hora local del cliente (por defecto America/Bogota).
 */

export const DEFAULT_TIME_ZONE = 'America/Bogota';

/**
 * Convierte los componentes UTC de un Date a medianoche UTC (00:00:00.000Z).
 */
export function toUTCStartOfDay(date: Date): Date {
  return new Date(
    Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate(), 0, 0, 0, 0)
  );
}

/**
 * Convierte los componentes LOCALES de un Date (ej. desde un date picker)
 * a medianoche UTC conservando exactamente año, mes y día visual.
 */
export function toUTCStartOfDayFromLocal(date: Date): Date {
  return new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate(), 0, 0, 0, 0));
}

/**
 * Procesa una fecha proveniente del servidor (asumida en UTC) y construye un Date local
 * con los mismos componentes visuales (año/mes/día) para renderizar sin desfase en UI.
 */
export function fromUTC(date: Date | string | null | undefined): Date {
  if (!date) return new Date();
  const parsed = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return new Date();
  return new Date(parsed.getUTCFullYear(), parsed.getUTCMonth(), parsed.getUTCDate(), 0, 0, 0, 0);
}

/**
 * Extrae una cadena YYYY-MM-DD segura en UTC a partir de un Date o ISO string.
 */
export function toCalendarYMD(date: Date | string | null | undefined): string {
  if (!date) return '';
  if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
    return date.trim();
  }
  const parsed = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return '';
  const y = parsed.getUTCFullYear();
  const m = String(parsed.getUTCMonth() + 1).padStart(2, '0');
  const d = String(parsed.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parsea una fecha calendario YYYY-MM-DD a mediodía UTC (12:00:00Z), evitando cambios
 * de día en cualquier zona horaria entre UTC-11 y UTC+11.
 */
export function parseDateStringToUTCMidday(ymd: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const dt = new Date(Date.UTC(year, month - 1, day, 12, 0, 0, 0));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) {
    return null;
  }
  return dt;
}

/**
 * Retorna la fecha actual en formato YYYY-MM-DD para la zona horaria indicada.
 */
export function getTodayInTimeZone(
  timeZone: string = DEFAULT_TIME_ZONE,
  now: Date = new Date()
): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

/**
 * Formatea una fecha calendario (UTC) en español legible sin desplazamiento horario.
 * Ejemplo: "2026-12-01T00:00:00.000Z" -> "1 dic 2026"
 */
export function formatCalendarDate(
  date: Date | string | null | undefined,
  locale = 'es-CO'
): string {
  if (!date) return '';
  const ymd = toCalendarYMD(date);
  if (!ymd) return '';
  const midday = parseDateStringToUTCMidday(ymd);
  if (!midday) return '';
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(midday);
}

/**
 * Formatea una marca temporal completa (fecha + hora) en zona horaria de Colombia.
 */
export function formatColombianDateTime(
  date: Date | string | null | undefined,
  timeZone: string = DEFAULT_TIME_ZONE
): string {
  if (!date) return '';
  const parsed = typeof date === 'string' ? new Date(date) : date;
  if (Number.isNaN(parsed.getTime())) return '';
  return new Intl.DateTimeFormat('es-CO', {
    timeZone,
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(parsed);
}
