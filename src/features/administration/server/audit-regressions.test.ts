import test from 'node:test';
import assert from 'node:assert/strict';
import { createTestDatabase } from './test-db';
import { manage, snapshot } from './manage';
import {
  userCatalog,
  userLessonDetail,
  userSupportResources,
} from '@/features/learning/server/access';
import type { User } from '@/features/auth/types';

test('Regresiones de auditoría: snapshot incluye cohortes completas y recursos, drip valida días, saveLesson conserva orden/fecha y userCatalog respeta vigencia de cohortes', async () => {
  const { adapter } = await createTestDatabase();
  try {
    const admin: User = {
      id: 'admin-reg-1',
      name: 'Admin Auditoría',
      username: 'admin.audit',
      role: 'admin',
    };

    await manage(
      {
        action: 'institution',
        id: 'inst-audit',
        name: 'Instituto Auditoría',
        shortName: 'IAUD',
        city: 'Medellín',
        color: 'teal',
      },
      admin
    );

    await manage(
      {
        action: 'subject',
        institutionId: 'inst-audit',
        name: 'Sistemas Distribuidos',
        code: 'SD-101',
        icon: 'network',
      },
      admin
    );
    const snapSub = await snapshot(admin);
    const createdSub = snapSub.subjects.find((s) => s.code === 'SD-101');
    assert.ok(createdSub);
    const subjectId = createdSub.id;

    await manage({ action: 'topic', subjectId, name: 'Unidad 1' }, admin);
    const snapTopic = await snapshot(admin);
    const topicId = snapTopic.subjects.find((s) => s.id === subjectId)?.topics[0]?.id;
    assert.ok(topicId);

    await manage(
      {
        action: 'saveLesson',
        subjectId,
        topicId,
        id: 'les-1',
        title: 'Clase 1',
        publish: true,
        frames: [{ id: 'f1', title: 'Intro', section: 'U1', line: 1, blocks: [] }],
      },
      admin
    );

    await manage({ action: 'reorderLessons', lessonIds: ['les-1'] }, admin);
    const scheduledIso = '2026-01-10T10:00:00.000Z';
    await manage(
      { action: 'setLessonPublishDate', lessonId: 'les-1', publishAt: scheduledIso },
      admin
    );

    await manage(
      {
        action: 'saveLesson',
        subjectId,
        topicId,
        lessonId: 'les-1',
        title: 'Clase 1 Editada',
        publish: true,
        frames: [{ id: 'f1', title: 'Intro', section: 'U1', line: 1, blocks: [] }],
      },
      admin
    );

    const snapAfterSave = await snapshot(admin);
    const savedLesson = snapAfterSave.lessons.find((l) => l.id === 'les-1');
    assert.equal(savedLesson?.order, 0);
    assert.equal(savedLesson?.publishAt, scheduledIso);

    // Catálogo ligero (includeFrames=false) omite frames pero conserva frameCount y revision
    const summaryCat = await userCatalog(admin, { includeFrames: false });
    const summaryLesson = summaryCat.lessons.find((l) => l.id === 'les-1');
    assert.ok(summaryLesson);
    assert.equal(summaryLesson.frames.length, 0);
    assert.equal(summaryLesson.frameCount, 1);
    assert.ok((summaryLesson.revision ?? 0) >= 2);

    // Carga bajo demanda devuelve los frames completos solo para la clase solicitada
    const detailLesson = await userLessonDetail(admin, 'les-1');
    assert.ok(detailLesson);
    assert.equal(detailLesson.frames.length, 1);
    assert.equal(detailLesson.frameCount, 1);
    assert.equal(detailLesson.revision, summaryLesson.revision);

    const grpRes = (await manage(
      {
        action: 'createGroup',
        subjectId,
        name: 'Cohorte Expirada',
        code: 'SD-EXP-2025',
        startDate: '2025-01-01T00:00:00.000Z',
        endDate: '2025-06-01T00:00:00.000Z',
      },
      admin
    )) as { id: string };

    await assert.rejects(
      () =>
        manage(
          {
            action: 'saveSupportResource',
            subjectId,
            type: 'link',
            title: 'XSS Link',
            url: 'javascript:alert(1)',
          },
          admin
        ),
      /http:\/\/ o https:\/\//
    );

    await manage(
      {
        action: 'saveSupportResource',
        subjectId,
        type: 'link',
        title: 'Documentación Oficial',
        url: 'https://example.org/docs',
      },
      admin
    );

    const snap = await snapshot(admin);
    const grpSnap = snap.groups.find((g) => g.id === grpRes.id);
    assert.equal(grpSnap?.code, 'SD-EXP-2025');
    assert.equal(grpSnap?.startDate, '2025-01-01T00:00:00.000Z');
    assert.equal(grpSnap?.endDate, '2025-06-01T00:00:00.000Z');
    assert.equal(snap.supportResources.length, 1);
    assert.equal(snap.supportResources[0].title, 'Documentación Oficial');

    await assert.rejects(
      () =>
        manage(
          {
            action: 'generateGroupDripSchedule',
            groupId: grpRes.id,
            startDate: '2026-03-01',
            daysOfWeek: [99],
            timeOfDay: '08:00',
          },
          admin
        ),
      /día de la semana válido/
    );

    await manage(
      {
        action: 'student',
        name: 'Estudiante Cohorte',
        username: 'est.cohorte',
        password: 'ClaveEstudiante2026',
        institutionId: 'inst-audit',
        subjectIds: [subjectId],
      },
      admin
    );
    const snapUsers = await snapshot(admin);
    const student = snapUsers.users.find((u) => u.username === 'est.cohorte') as User;
    assert.ok(student);

    await manage(
      {
        action: 'assignStudentGroup',
        userId: student.id,
        subjectId,
        groupId: grpRes.id,
      },
      admin
    );

    const catExpired = await userCatalog(student);
    assert.equal(catExpired.lessons.length, 0);
    assert.equal(await userLessonDetail(student, 'les-1'), null);

    await manage({ action: 'banStudent', userId: student.id, subjectId, reason: 'Prueba' }, admin);
    const resBanned = await userSupportResources(student, subjectId);
    assert.equal(resBanned.length, 0);

    await manage({ action: 'assign', userId: student.id, subjectIds: [] }, admin);
    const snapAfterUnenroll = await snapshot(admin);
    assert.equal(snapAfterUnenroll.groupMembers.filter((gm) => gm.userId === student.id).length, 0);
  } finally {
    await adapter.close();
  }
});
