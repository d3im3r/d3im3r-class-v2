import test from 'node:test';
import assert from 'node:assert/strict';
import { SUBJECT_AREAS, normalizeSubjectArea, getSubjectAreaMeta } from './subject-areas';

test('soporta las 14 áreas visuales de materias y aplica fallback seguro', () => {
  assert.equal(SUBJECT_AREAS.length, 14);
  for (const area of SUBJECT_AREAS) {
    assert.equal(normalizeSubjectArea(area.id), area.id);
    assert.equal(getSubjectAreaMeta(area.id).badge, area.badge);
  }
  assert.equal(normalizeSubjectArea('desconocida'), 'code');
  assert.equal(normalizeSubjectArea(null), 'code');
  assert.equal(getSubjectAreaMeta(undefined).id, 'code');
});
