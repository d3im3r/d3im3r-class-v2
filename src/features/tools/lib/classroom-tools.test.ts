import test from 'node:test';
import assert from 'node:assert/strict';
import {
  generateBalancedGroups,
  moveStudentBetweenGroups,
  parseManualStudents,
  resolveClassroomStudents,
  type ClassroomSnapshot,
} from './classroom-tools';

const sampleSnapshot: ClassroomSnapshot = {
  subjects: [
    {
      id: 'sub-1',
      institutionId: 'inst-1',
      code: 'WEB-1',
      name: 'Desarrollo Web I',
      description: '',
      icon: 'code',
      topics: [],
    },
  ],
  groups: [
    { id: 'grp-a', subjectId: 'sub-1', name: 'Cohorte A', createdAt: 1700000000000 },
    { id: 'grp-b', subjectId: 'sub-1', name: 'Cohorte B', createdAt: 1700000001000 },
  ],
  users: [
    { id: 'u-teacher', name: 'Profe Deimer', username: 'deimer', role: 'teacher' },
    { id: 'u-1', name: 'Carlos Pérez', username: 'carlos', role: 'student' },
    { id: 'u-2', name: 'Ana López', username: 'ana', role: 'student' },
    { id: 'u-3', name: 'Mateo Ruiz', username: 'mateo', role: 'student' },
    { id: 'u-banned', name: 'Baneado Test', username: 'banned', role: 'student' },
  ],
  enrollments: [
    { userId: 'u-teacher', subjectId: 'sub-1' },
    { userId: 'u-1', subjectId: 'sub-1' },
    { userId: 'u-2', subjectId: 'sub-1' },
    { userId: 'u-3', subjectId: 'sub-1' },
    { userId: 'u-banned', subjectId: 'sub-1' },
  ],
  groupMembers: [
    { groupId: 'grp-a', userId: 'u-1', subjectId: 'sub-1' },
    { groupId: 'grp-a', userId: 'u-2', subjectId: 'sub-1' },
    { groupId: 'grp-b', userId: 'u-3', subjectId: 'sub-1' },
  ],
  bans: [{ userId: 'u-banned', subjectId: 'sub-1' }],
};

test('resuelve estudiantes activos por asignatura y cohorte excluyendo docentes y baneados', () => {
  const all = resolveClassroomStudents(sampleSnapshot, 'sub-1', 'all');
  assert.deepEqual(
    all.map((s) => s.id),
    ['u-2', 'u-1', 'u-3'] // orden alfabético: Ana, Carlos, Mateo
  );

  const cohortA = resolveClassroomStudents(sampleSnapshot, 'sub-1', 'grp-a');
  assert.deepEqual(
    cohortA.map((s) => s.id),
    ['u-2', 'u-1']
  );

  const cohortB = resolveClassroomStudents(sampleSnapshot, 'sub-1', 'grp-b');
  assert.deepEqual(
    cohortB.map((s) => s.id),
    ['u-3']
  );
});

test('parsea listas manuales eliminando vacíos y duplicados sin distinción de mayúsculas', () => {
  const parsed = parseManualStudents('  Ana López \n\nana lópez\nCarlos Pérez\n');
  assert.equal(parsed.length, 2);
  assert.equal(parsed[0].name, 'Ana López');
  assert.equal(parsed[1].name, 'Carlos Pérez');
});

test('genera equipos balanceados por número de equipos o por tamaño máximo y permite mover miembros', () => {
  const students = parseManualStudents('A\nB\nC\nD\nE\nF\nG');
  const deterministicRng = () => 0.42;

  const byCount = generateBalancedGroups(students, {
    mode: 'byCount',
    value: 3,
    rng: deterministicRng,
  });
  assert.equal(byCount.length, 3);
  assert.deepEqual(
    byCount.map((g) => g.members.length).sort((a, b) => a - b),
    [2, 2, 3]
  );

  const bySize = generateBalancedGroups(students, {
    mode: 'bySize',
    value: 2,
    rng: deterministicRng,
  });
  assert.equal(bySize.length, 4);
  const totalMembers = bySize.reduce((acc, g) => acc + g.members.length, 0);
  assert.equal(totalMembers, 7);

  // Mover un integrante del equipo 1 al equipo 2
  const studentToMove = byCount[0].members[0];
  const moved = moveStudentBetweenGroups(byCount, studentToMove.id, byCount[0].id, byCount[1].id);
  assert.equal(
    moved[0].members.some((m) => m.id === studentToMove.id),
    false
  );
  assert.equal(
    moved[1].members.some((m) => m.id === studentToMove.id),
    true
  );
  // Inmutabilidad: el arreglo original no cambia
  assert.equal(
    byCount[0].members.some((m) => m.id === studentToMove.id),
    true
  );
});
