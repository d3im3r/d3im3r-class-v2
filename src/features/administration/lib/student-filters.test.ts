import test from 'node:test';
import assert from 'node:assert/strict';
import {
  filterStudents,
  groupStudents,
  paginateItems,
  type StudentFilterContext,
} from './student-filters';

const baseCtx: StudentFilterContext = {
  institutions: [
    {
      id: 'poli',
      name: 'Politécnico JIC',
      shortName: 'Poli JIC',
      city: 'Medellín',
      color: 'green',
    },
    { id: 'sena', name: 'SENA', shortName: 'SENA', city: 'Medellín', color: 'blue' },
  ],
  subjects: [
    {
      id: 'prog',
      institutionId: 'poli',
      name: 'Programación I',
      code: 'PROG-01',
      description: '',
      icon: 'code',
      topics: [],
    },
    {
      id: 'rob',
      institutionId: 'sena',
      name: 'Robótica',
      code: 'ROB-01',
      description: '',
      icon: 'robot',
      topics: [],
    },
  ],
  groups: [
    { id: 'g1', subjectId: 'prog', name: 'Grupo 01 - Diurno', createdAt: 1 },
    { id: 'g2', subjectId: 'prog', name: 'Grupo 02 - Nocturno', createdAt: 2 },
  ],
  students: [
    { id: 'u1', name: 'Ana Pérez', username: 'ana@poli.edu', role: 'student' },
    { id: 'u2', name: 'Carlos Gómez', username: 'carlos@poli.edu', role: 'student' },
    { id: 'u3', name: 'Beatriz Luna', username: 'beatriz@sena.edu', role: 'student' },
    { id: 'u4', name: 'Diego Sin Asignar', username: 'diego@correo.com', role: 'student' },
  ],
  enrollments: [
    { userId: 'u1', subjectId: 'prog' },
    { userId: 'u2', subjectId: 'prog' },
    { userId: 'u3', subjectId: 'rob' },
  ],
  groupMembers: [
    { groupId: 'g1', userId: 'u1', subjectId: 'prog' },
    { groupId: 'g2', userId: 'u2', subjectId: 'prog' },
  ],
};

test('filtra alumnos por institución, materia, grupo y búsqueda sin tildes', () => {
  const byInst = filterStudents(baseCtx, {
    query: '',
    institutionId: 'poli',
    subjectId: '',
    groupId: '',
  });
  assert.deepEqual(
    byInst.map((u) => u.id),
    ['u1', 'u2']
  );

  const byGroup = filterStudents(baseCtx, {
    query: '',
    institutionId: 'poli',
    subjectId: 'prog',
    groupId: 'g2',
  });
  assert.deepEqual(
    byGroup.map((u) => u.id),
    ['u2']
  );

  const bySearch = filterStudents(baseCtx, {
    query: 'perez',
    institutionId: '',
    subjectId: '',
    groupId: '',
  });
  assert.deepEqual(
    bySearch.map((u) => u.id),
    ['u1']
  );

  const unassigned = filterStudents(baseCtx, {
    query: '',
    institutionId: '',
    subjectId: '__unassigned__',
    groupId: '',
  });
  assert.deepEqual(
    unassigned.map((u) => u.id),
    ['u4']
  );
});

test('agrupa alumnos por materia y por cohorte/grupo sin duplicar en sin asignar', () => {
  const all = filterStudents(baseCtx, {
    query: '',
    institutionId: '',
    subjectId: '',
    groupId: '',
  });

  const bySubject = groupStudents(
    all,
    baseCtx,
    { query: '', institutionId: '', subjectId: '', groupId: '' },
    'subject'
  );
  assert.deepEqual(
    bySubject.map((b) => [b.id, b.students.map((s) => s.id)]),
    [
      ['subject:prog', ['u1', 'u2']],
      ['subject:rob', ['u3']],
      ['subject:__unassigned__', ['u4']],
    ]
  );

  const byGroup = groupStudents(
    all,
    baseCtx,
    { query: '', institutionId: '', subjectId: '', groupId: '' },
    'group'
  );
  assert.deepEqual(
    byGroup.map((b) => [b.id, b.students.map((s) => s.id)]),
    [
      ['group:g1', ['u1']],
      ['group:g2', ['u2']],
      ['group:__no_group__', ['u3', 'u4']],
    ]
  );
});

test('pagina listas grandes de estudiantes correctamente', () => {
  const many = Array.from({ length: 53 }, (_, i) => i + 1);
  const p1 = paginateItems(many, 1, 20);
  assert.equal(p1.totalPages, 3);
  assert.equal(p1.items.length, 20);
  assert.equal(p1.startIndex, 0);
  assert.equal(p1.endIndex, 20);

  const p3 = paginateItems(many, 99, 20);
  assert.equal(p3.page, 3);
  assert.equal(p3.items.length, 13);
});
