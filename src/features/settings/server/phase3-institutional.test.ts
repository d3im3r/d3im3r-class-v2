import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from '@/features/administration/server/test-db';
import { createUser } from '@/features/auth/server/auth';
import { execute, queryOne } from '@/features/administration/server/database';
import { getRateLimitConfig } from '@/lib/rate-limiter';
import { getSystemSettings, updateSystemSettings } from '@/features/settings/server/settings';
import { getUserProfileStatus, updateUserProfile } from '@/features/auth/server/profile';
import {
  createAnnouncement,
  deleteAnnouncement,
  listAnnouncementsForUser,
  toggleAnnouncementPin,
} from '@/features/announcements/server/announcements';
import { getCourseAnalytics } from '@/features/analytics/server/analytics';

test('Fase 3: SystemSettings persiste cambios y sincroniza el rate limiter en memoria', async () => {
  const { adapter } = await createTestDatabase();
  try {
    const initial = await getSystemSettings();
    assert.equal(initial.requireDataConsent, false);
    assert.equal(initial.defaultPalette, 'default');

    const updated = await updateSystemSettings({
      siteTitle: 'Aula SENA',
      defaultPalette: 'supabase',
      defaultThemeMode: 'dark',
      requireDataConsent: true,
      rateLimitUserPerMin: 240,
      rateLimitAuthPerMin: 15,
    });

    assert.equal(updated.siteTitle, 'Aula SENA');
    assert.equal(updated.defaultPalette, 'supabase');
    assert.equal(updated.defaultThemeMode, 'dark');
    assert.equal(updated.requireDataConsent, true);

    const rl = getRateLimitConfig();
    assert.equal(rl.userRequestsPerMinute, 240);
    assert.equal(rl.authRequestsPerMinute, 15);

    // Persistencia real tras nueva lectura
    const reloaded = await getSystemSettings();
    assert.equal(reloaded.siteTitle, 'Aula SENA');
    assert.equal(reloaded.requireDataConsent, true);
  } finally {
    await adapter.close();
  }
});

test('Fase 3: Onboarding exige consentimiento cuando requireDataConsent está activo', async () => {
  const { adapter } = await createTestDatabase();
  try {
    const student = await createUser(
      { name: 'Laura Gómez', username: 'laura.gomez', password: 'password123' },
      'student'
    );

    // Por defecto no bloquea
    const before = await getUserProfileStatus(student.id);
    assert.equal(before.needsOnboarding, false);

    // Al activar política de consentimiento, exige onboarding
    await updateSystemSettings({ requireDataConsent: true });
    const required = await getUserProfileStatus(student.id);
    assert.equal(required.needsOnboarding, true);

    // Intentar guardar sin consentimiento falla
    await assert.rejects(
      () => updateUserProfile(student.id, { documentId: '101010', dataConsent: false }),
      /Debes autorizar el tratamiento de datos/
    );

    // Aceptar consentimiento completa el onboarding
    const saved = await updateUserProfile(student.id, {
      documentId: '101010',
      phone: '3001234567',
      dataConsent: true,
    });
    assert.equal(saved.dataConsent, true);
    assert.ok(saved.dataConsentAt);

    const after = await getUserProfileStatus(student.id);
    assert.equal(after.needsOnboarding, false);
    assert.equal(after.profile.documentId, '101010');
  } finally {
    await adapter.close();
  }
});

test('Fase 3: Anuncios aplican RBAC y aislamiento por asignatura y cohorte', async () => {
  const { adapter } = await createTestDatabase();
  try {
    const admin = await createUser(
      { name: 'Admin Principal', username: 'admin.p3', password: 'password123' },
      'admin'
    );
    const teacher = await createUser(
      { name: 'Docente Web', username: 'teacher.p3', password: 'password123' },
      'teacher'
    );
    const studentA = await createUser(
      { name: 'Alumno A', username: 'alumno.a', password: 'password123' },
      'student'
    );
    const studentB = await createUser(
      { name: 'Alumno B', username: 'alumno.b', password: 'password123' },
      'student'
    );

    // Buscar una asignatura existente o crear una mínima
    let sub = await queryOne<{ id: string }>('SELECT id FROM subjects LIMIT 1');
    if (!sub) {
      await execute('INSERT INTO institutions(id, data) VALUES ($1, $2)', [
        'inst-test',
        JSON.stringify({
          id: 'inst-test',
          name: 'Test Inst',
          shortName: 'TI',
          city: 'Bog',
          color: 'blue',
        }),
      ]);
      await execute('INSERT INTO subjects(id, institution_id, data) VALUES ($1, $2, $3)', [
        'sub-test',
        'inst-test',
        JSON.stringify({
          id: 'sub-test',
          institutionId: 'inst-test',
          name: 'Materia Test',
          code: 'MT1',
          description: '',
          icon: 'code',
          topics: [],
        }),
      ]);
      sub = { id: 'sub-test' };
    }

    await execute('INSERT INTO enrollments(user_id, subject_id) VALUES ($1, $2)', [
      teacher.id,
      sub.id,
    ]);
    await execute('INSERT INTO enrollments(user_id, subject_id) VALUES ($1, $2)', [
      studentA.id,
      sub.id,
    ]);
    await execute('INSERT INTO enrollments(user_id, subject_id) VALUES ($1, $2)', [
      studentB.id,
      sub.id,
    ]);

    await execute(
      'INSERT INTO subject_groups(id, subject_id, name, created_at) VALUES ($1, $2, $3, $4)',
      ['grp-a', sub.id, 'Cohorte A', Date.now()]
    );
    await execute(
      'INSERT INTO subject_groups(id, subject_id, name, created_at) VALUES ($1, $2, $3, $4)',
      ['grp-b', sub.id, 'Cohorte B', Date.now() + 1]
    );
    await execute('INSERT INTO group_members(group_id, user_id, subject_id) VALUES ($1, $2, $3)', [
      'grp-a',
      studentA.id,
      sub.id,
    ]);
    await execute('INSERT INTO group_members(group_id, user_id, subject_id) VALUES ($1, $2, $3)', [
      'grp-b',
      studentB.id,
      sub.id,
    ]);

    // Docente NO puede crear anuncio global
    await assert.rejects(
      () =>
        createAnnouncement(teacher, {
          title: 'Global no permitido',
          content: 'Texto',
          subjectId: 'global',
        }),
      /Solo un administrador/
    );

    const globalAnn = await createAnnouncement(admin, {
      title: 'Aviso Institucional',
      content: 'Bienvenidos al semestre',
      category: 'General',
      subjectId: 'global',
      pinned: true,
    });

    const cohortAAnn = await createAnnouncement(teacher, {
      title: 'Solo Cohorte A',
      content: 'Reunión mañana',
      category: 'Urgente',
      subjectId: sub.id,
      groupId: 'grp-a',
    });

    const listA = await listAnnouncementsForUser(studentA);
    const listB = await listAnnouncementsForUser(studentB);

    assert.equal(
      listA.some((a) => a.id === globalAnn.id),
      true
    );
    assert.equal(
      listA.some((a) => a.id === cohortAAnn.id),
      true
    );

    // Alumno B ve el global pero NO el de Cohorte A
    assert.equal(
      listB.some((a) => a.id === globalAnn.id),
      true
    );
    assert.equal(
      listB.some((a) => a.id === cohortAAnn.id),
      false
    );

    // Fijar y eliminar
    const toggled = await toggleAnnouncementPin(teacher, cohortAAnn.id, true);
    assert.equal(toggled.pinned, true);
    await deleteAnnouncement(teacher, cohortAAnn.id);
    const listAAfterDelete = await listAnnouncementsForUser(studentA);
    assert.equal(
      listAAfterDelete.some((a) => a.id === cohortAAnn.id),
      false
    );
  } finally {
    await adapter.close();
  }
});

test('Fase 3: Analítica calcula progreso real, niveles y excluye alumnos baneados', async () => {
  const { adapter } = await createTestDatabase();
  try {
    const admin = await createUser(
      { name: 'Admin Analítica', username: 'admin.an', password: 'password123' },
      'admin'
    );
    const sHigh = await createUser(
      { name: 'Ana Destacada', username: 'ana.an', password: 'password123' },
      'student'
    );
    const sRisk = await createUser(
      { name: 'Luis Riesgo', username: 'luis.an', password: 'password123' },
      'student'
    );
    const sBanned = await createUser(
      { name: 'Baneado An', username: 'banned.an', password: 'password123' },
      'student'
    );

    await execute('INSERT INTO institutions(id, data) VALUES ($1, $2)', [
      'inst-an',
      JSON.stringify({
        id: 'inst-an',
        name: 'Inst An',
        shortName: 'IA',
        city: 'Bog',
        color: 'green',
      }),
    ]);
    await execute('INSERT INTO subjects(id, institution_id, data) VALUES ($1, $2, $3)', [
      'sub-an',
      'inst-an',
      JSON.stringify({
        id: 'sub-an',
        institutionId: 'inst-an',
        name: 'Algoritmos',
        code: 'ALG-1',
        description: '',
        icon: 'code',
        topics: [{ id: 't1', name: 'Unidad 1' }],
      }),
    ]);

    const lessonObj = {
      id: 'les-an-1',
      title: 'Clase 1: Complejidad',
      subtitle: '',
      institutionId: 'inst-an',
      subjectId: 'sub-an',
      topicId: 't1',
      source: '',
      pdf: '',
      frames: [
        { id: 'f1', title: 'Intro', section: 'S1', line: 1, blocks: [] },
        { id: 'f2', title: 'Big O', section: 'S1', line: 2, blocks: [] },
        { id: 'f3', title: 'Ejemplos', section: 'S1', line: 3, blocks: [] },
        { id: 'f4', title: 'Ejercicios', section: 'S1', line: 4, blocks: [] },
      ],
      diagnostics: [],
      status: 'published',
      order: 1,
    };

    await execute(
      "INSERT INTO lessons(id, subject_id, status, revision, reviewed, data) VALUES ($1, $2, 'published', 1, 1, $3)",
      ['les-an-1', 'sub-an', JSON.stringify(lessonObj)]
    );

    for (const u of [sHigh, sRisk, sBanned]) {
      await execute('INSERT INTO enrollments(user_id, subject_id) VALUES ($1, $2)', [
        u.id,
        'sub-an',
      ]);
    }
    await execute(
      'INSERT INTO subject_bans(user_id, subject_id, reason, banned_at) VALUES ($1, $2, $3, $4)',
      [sBanned.id, 'sub-an', 'Inactivo', new Date().toISOString()]
    );

    // Ana completa los 4 frames (100% -> destacado), Luis completa 0 (0% -> en-riesgo)
    for (const fid of ['f1', 'f2', 'f3', 'f4']) {
      await execute('INSERT INTO progress(user_id, lesson_id, frame_id) VALUES ($1, $2, $3)', [
        sHigh.id,
        'les-an-1',
        fid,
      ]);
    }

    const report = await getCourseAnalytics(admin, 'sub-an');
    assert.equal(report.summary.totalStudents, 2); // excluye al baneado
    assert.equal(report.summary.averageProgressPct, 50);
    assert.equal(report.summary.highPerformersCount, 1);
    assert.equal(report.summary.atRiskCount, 1);
    assert.equal(report.lessons[0].averageCompletionPct, 50);
    assert.equal(report.lessons[0].completedStudents, 1);

    const anaRow = report.students.find((s) => s.userId === sHigh.id);
    const luisRow = report.students.find((s) => s.userId === sRisk.id);
    assert.equal(anaRow?.tier, 'destacado');
    assert.equal(anaRow?.completionPct, 100);
    assert.equal(luisRow?.tier, 'en-riesgo');
    assert.equal(luisRow?.completionPct, 0);
  } finally {
    await adapter.close();
  }
});
