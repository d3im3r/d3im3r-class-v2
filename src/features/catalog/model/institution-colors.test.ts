import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getInstitutionColorMeta,
  INSTITUTION_COLORS,
  normalizeInstitutionColor,
} from './institution-colors';

test('soporta los 12 identificadores visuales institucionales y aplica fallback seguro', () => {
  assert.equal(INSTITUTION_COLORS.length, 12);

  for (const color of INSTITUTION_COLORS) {
    assert.equal(normalizeInstitutionColor(color.id), color.id);
    assert.equal(getInstitutionColorMeta(color.id).hex, color.hex);
  }

  assert.equal(normalizeInstitutionColor('invalido'), 'blue');
  assert.equal(normalizeInstitutionColor(undefined), 'blue');
});
