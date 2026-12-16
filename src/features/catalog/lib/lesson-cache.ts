import type { Catalog, Lesson } from '@/features/catalog/model/types';

const CACHE_PREFIX = 'aula:lesson:v1:';
const INDEX_KEY = 'aula:lesson:v1:index';
const MAX_CACHED_LESSONS = 15;

type CachedLessonEntry = {
  revision: number;
  status: string;
  cachedAt: number;
  lesson: Lesson;
};

type CacheIndexItem = {
  key: string;
  cachedAt: number;
};

const memoryFallback = new Map<string, CachedLessonEntry>();

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {}
  return null;
}

function makeKey(userId: string, lessonId: string): string {
  return `${CACHE_PREFIX}${userId}:${lessonId}`;
}

function readIndex(storage: Storage): CacheIndexItem[] {
  try {
    const raw = storage.getItem(INDEX_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeIndex(storage: Storage, items: CacheIndexItem[]) {
  try {
    storage.setItem(INDEX_KEY, JSON.stringify(items));
  } catch {}
}

/**
 * Obtiene una clase desde la caché local únicamente si coincide exactamente
 * con la revisión y estado actuales reportados por el catálogo del servidor.
 * Si el docente editó o recompiló la clase (revision cambió), devuelve null
 * para forzar la descarga de la nueva versión.
 */
export function getCachedLesson(
  userId: string,
  lessonId: string,
  expectedRevision?: number,
  expectedStatus?: string
): Lesson | null {
  const key = makeKey(userId, lessonId);
  let entry: CachedLessonEntry | null = null;

  const storage = getStorage();
  if (storage) {
    try {
      const raw = storage.getItem(key);
      if (raw) entry = JSON.parse(raw) as CachedLessonEntry;
    } catch {
      entry = null;
    }
  }
  if (!entry) {
    entry = memoryFallback.get(key) ?? null;
  }
  if (!entry || !entry.lesson || !Array.isArray(entry.lesson.frames)) {
    return null;
  }

  if (expectedRevision !== undefined && entry.revision !== expectedRevision) {
    return null;
  }
  if (expectedStatus !== undefined && entry.status !== expectedStatus) {
    return null;
  }

  return entry.lesson;
}

/**
 * Guarda una clase descargada en caché persistente con política LRU (máximo 15 clases)
 * para ahorrar ancho de banda de Vercel y egress de Supabase sin saturar localStorage.
 */
export function setCachedLesson(userId: string, lesson: Lesson): void {
  if (!lesson.id || !Array.isArray(lesson.frames) || lesson.frames.length === 0) return;

  const key = makeKey(userId, lesson.id);
  const now = Date.now();
  const entry: CachedLessonEntry = {
    revision: lesson.revision ?? 1,
    status: lesson.status ?? 'published',
    cachedAt: now,
    lesson,
  };

  memoryFallback.set(key, entry);
  if (memoryFallback.size > MAX_CACHED_LESSONS) {
    const oldestKey = memoryFallback.keys().next().value;
    if (oldestKey) memoryFallback.delete(oldestKey);
  }

  const storage = getStorage();
  if (!storage) return;

  let index = readIndex(storage).filter((i) => i.key !== key);
  index.push({ key, cachedAt: now });

  // Evicción LRU si superamos el máximo de clases cacheadas
  while (index.length > MAX_CACHED_LESSONS) {
    const evicted = index.shift();
    if (evicted) {
      try {
        storage.removeItem(evicted.key);
      } catch {}
    }
  }

  const serialized = JSON.stringify(entry);
  try {
    storage.setItem(key, serialized);
    writeIndex(storage, index);
  } catch {
    // Si localStorage llegó a su cuota, expulsar las más antiguas y reintentar una vez
    while (index.length > 1) {
      const evicted = index.shift();
      if (evicted) {
        try {
          storage.removeItem(evicted.key);
        } catch {}
      }
      try {
        storage.setItem(key, serialized);
        writeIndex(storage, index);
        return;
      } catch {}
    }
  }
}

export function clearLessonCache(userId?: string): void {
  const prefix = userId ? `${CACHE_PREFIX}${userId}:` : CACHE_PREFIX;
  for (const key of Array.from(memoryFallback.keys())) {
    if (key.startsWith(prefix)) memoryFallback.delete(key);
  }

  const storage = getStorage();
  if (!storage) return;
  try {
    const index = readIndex(storage);
    const remaining: CacheIndexItem[] = [];
    for (const item of index) {
      if (item.key.startsWith(prefix)) {
        storage.removeItem(item.key);
      } else {
        remaining.push(item);
      }
    }
    if (remaining.length === 0) storage.removeItem(INDEX_KEY);
    else writeIndex(storage, remaining);
  } catch {}
}

/**
 * Fusiona un catálogo ligero recién traído del servidor con el estado en memoria:
 * conserva los frames ya descargados solo si revision y status no cambiaron.
 */
export function mergeCatalogSummary(previous: Catalog, nextSummary: Catalog): Catalog {
  const prevById = new Map(previous.lessons.map((l) => [l.id, l]));
  return {
    institutions: nextSummary.institutions,
    subjects: nextSummary.subjects,
    lessons: nextSummary.lessons.map((fresh) => {
      if (fresh.frames.length > 0) return fresh;
      const cached = prevById.get(fresh.id);
      if (
        cached &&
        cached.frames.length > 0 &&
        cached.revision === fresh.revision &&
        cached.status === fresh.status &&
        (fresh.frameCount === undefined || fresh.frameCount > 0)
      ) {
        return {
          ...fresh,
          frames: cached.frames,
          diagnostics: cached.diagnostics,
          source: cached.source,
        };
      }
      return fresh;
    }),
  };
}
