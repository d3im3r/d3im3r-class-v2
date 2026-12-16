import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clearLessonCache,
  getCachedLesson,
  mergeCatalogSummary,
  setCachedLesson,
} from './lesson-cache';
import type { Catalog, Lesson } from '@/features/catalog/model/types';

function sampleLesson(overrides: Partial<Lesson> = {}): Lesson {
  return {
    id: 'les-1',
    title: 'Clase 1',
    subtitle: 'Intro',
    institutionId: 'inst-1',
    subjectId: 'sub-1',
    topicId: 'top-1',
    source: '',
    pdf: '',
    status: 'published',
    revision: 1,
    frameCount: 2,
    frames: [
      { id: 'f1', title: 'Bloque 1', section: 'S1', line: 1, blocks: [] },
      { id: 'f2', title: 'Bloque 2', section: 'S1', line: 2, blocks: [] },
    ],
    diagnostics: [],
    ...overrides,
  };
}

test('caché de clases entrega hit cuando revision/status coinciden e invalida al actualizar', () => {
  clearLessonCache();
  const lesson = sampleLesson({ revision: 2, status: 'published' });
  setCachedLesson('u1', lesson);

  const hit = getCachedLesson('u1', 'les-1', 2, 'published');
  assert.ok(hit);
  assert.equal(hit.frames.length, 2);

  // El docente actualizó la clase a revisión 3 -> debe invalidar caché
  const missRevision = getCachedLesson('u1', 'les-1', 3, 'published');
  assert.equal(missRevision, null);

  // Cambió el estado a draft -> debe invalidar caché
  const missStatus = getCachedLesson('u1', 'les-1', 2, 'draft');
  assert.equal(missStatus, null);

  // Aislado por usuario
  assert.equal(getCachedLesson('u2', 'les-1', 2, 'published'), null);

  clearLessonCache('u1');
  assert.equal(getCachedLesson('u1', 'les-1', 2, 'published'), null);
});

test('mergeCatalogSummary preserva frames sin cambios y limpia los de clases actualizadas', () => {
  const prev: Catalog = {
    institutions: [],
    subjects: [],
    lessons: [sampleLesson({ id: 'l1', revision: 1 }), sampleLesson({ id: 'l2', revision: 1 })],
  };

  const nextSummary: Catalog = {
    institutions: [],
    subjects: [],
    lessons: [
      sampleLesson({ id: 'l1', revision: 1, frames: [], frameCount: 2 }),
      sampleLesson({ id: 'l2', revision: 2, frames: [], frameCount: 3 }),
    ],
  };

  const merged = mergeCatalogSummary(prev, nextSummary);
  assert.equal(merged.lessons[0].frames.length, 2);
  assert.equal(merged.lessons[1].frames.length, 0);
  assert.equal(merged.lessons[1].frameCount, 3);
});
