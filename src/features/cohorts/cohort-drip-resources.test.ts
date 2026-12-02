import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '@/features/administration/server/test-db';
import { setup, login } from '@/features/auth/server/auth';
import { manage, snapshot } from '@/features/administration/server/manage';
import { canReadLesson, userSupportResources } from '@/features/learning/server/access';

await createTestDatabase();

test('Fase 1: Cohortes con fechas, códigos de inscripción, drip scheduler y recursos de apoyo', async () => {
  // 1. Setup profesor y alumno
  const teacher = await setup({
    name: 'Profesor Cohortes',
    username: 'prof.cohortes',
    password: 'Password-2026-Test',
  });

  await manage(
    {
      action: 'student',
      name: 'Estudiante Drip',
      username: 'estudiante.drip',
      password: 'Password-2026-Test',
    },
    teacher
  );
  const student = await login({ username: 'estudiante.drip', password: 'Password-2026-Test' });

  // 2. Crear cohorte con código y ventana de fechas
  const now = new Date();
  const pastStart = new Date(now.getTime() - 86400000 * 2).toISOString(); // Inició hace 2 días
  const futureEnd = new Date(now.getTime() + 86400000 * 30).toISOString(); // Termina en 30 días

  const groupRes = await manage(
    {
      action: 'createGroup',
      subjectId: 'diseno-web-1',
      name: 'Grupo 2026-A',
      code: 'DW-2026A',
      startDate: pastStart,
      endDate: futureEnd,
    },
    teacher
  );

  assert.ok(groupRes.ok);
  assert.equal(groupRes.code, 'DW-2026A');

  // 3. Estudiante se inscribe usando el código de grupo
  const joinRes = await manage(
    {
      action: 'joinGroupByCode',
      code: 'DW-2026A',
    },
    student
  );

  assert.ok(joinRes.ok);
  assert.equal(joinRes.groupId, groupRes.id);

  // 4. Recursos de Apoyo (global vs por clase)
  // 4.1 Recurso global de la materia
  const globalResource = await manage(
    {
      action: 'saveSupportResource',
      subjectId: 'diseno-web-1',
      type: 'link',
      title: 'Documentación Oficial MDN CSS',
      url: 'https://developer.mozilla.org/css',
    },
    teacher
  );
  assert.ok(globalResource.ok);

  // 4.2 Recurso asociado a clase 'flexbox'
  const lessonResource = await manage(
    {
      action: 'saveSupportResource',
      subjectId: 'diseno-web-1',
      lessonId: 'flexbox',
      type: 'file',
      title: 'Guía de Ejercicios Flexbox.pdf',
      path: 'guides/flexbox-taller.pdf',
      mime: 'application/pdf',
      size: 10240,
    },
    teacher
  );
  assert.ok(lessonResource.ok);

  // El estudiante puede ver ambos recursos mientras la clase esté abierta
  let studentResources = await userSupportResources(student, 'diseno-web-1');
  assert.equal(studentResources.length, 2);

  // 5. Generar Drip Schedule (programación automática) para el grupo
  // Programar a futuro para bloquear la clase
  const futureDate = new Date(now.getTime() + 86400000 * 5).toISOString(); // En 5 días
  await manage(
    {
      action: 'setGroupLessonRelease',
      groupId: groupRes.id,
      lessonId: 'flexbox',
      status: 'published',
      publishAt: futureDate,
    },
    teacher
  );

  // Ahora la clase 'flexbox' tiene candado para el estudiante
  const canReadLocked = await canReadLesson(student, 'flexbox');
  assert.equal(canReadLocked, false);

  // El recurso de la clase 'flexbox' se oculta con el candado, pero el global sigue visible
  studentResources = await userSupportResources(student, 'diseno-web-1');
  assert.equal(studentResources.length, 1);
  assert.equal(studentResources[0].title, 'Documentación Oficial MDN CSS');

  // 6. Al expirar la cohorte (fecha_fin en el pasado), se revoca el acceso
  const expiredEnd = new Date(now.getTime() - 3600000).toISOString(); // Expiró hace 1 hora
  await manage(
    {
      action: 'updateGroup',
      groupId: groupRes.id,
      endDate: expiredEnd,
    },
    teacher
  );

  // Acceso a recursos revocado por expiración de cohorte
  studentResources = await userSupportResources(student, 'diseno-web-1');
  assert.equal(studentResources.length, 0);

  // 7. Limpieza y borrado de recurso
  const deleteRes = await manage(
    {
      action: 'deleteSupportResource',
      id: globalResource.id,
    },
    teacher
  );
  assert.ok(deleteRes.ok);
});
