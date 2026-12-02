'use client';

import type { RouletteHistoryEntry, WorkGroup } from './classroom-tools';

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function safeSlug(label: string): string {
  return (
    label
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9_-]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .toLowerCase() || 'aula'
  );
}

/**
 * Exporta el historial de participación y notas de la Ruleta a un libro Excel estilizado.
 */
export async function exportRouletteToExcel(params: {
  subjectName: string;
  cohortName?: string;
  history: RouletteHistoryEntry[];
}): Promise<void> {
  const ExcelJS = (await import('exceljs')).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Aula · d3im3r';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Participación Ruleta');
  sheet.columns = [
    { header: 'Turno', key: 'turn', width: 10 },
    { header: 'Estudiante', key: 'name', width: 34 },
    { header: 'Usuario / ID', key: 'username', width: 24 },
    { header: 'Calificación', key: 'score', width: 15 },
    { header: 'Observación', key: 'note', width: 36 },
    { header: 'Hora', key: 'selectedAt', width: 22 },
  ];

  // Banner institucional superior
  sheet.spliceRows(1, 0, [
    `AULA · REPORTE DE PARTICIPACIÓN (${params.subjectName}${params.cohortName ? ` · ${params.cohortName}` : ''})`,
  ]);
  sheet.mergeCells('A1:F1');
  const titleRow = sheet.getRow(1);
  titleRow.height = 28;
  titleRow.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
  titleRow.alignment = { vertical: 'middle', horizontal: 'left' };
  titleRow.getCell(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF14274C' },
  };

  // Encabezado de tabla en fila 2
  const headerRow = sheet.getRow(2);
  headerRow.height = 22;
  headerRow.font = { bold: true, color: { argb: 'FF14274C' } };
  headerRow.eachCell((cell) => {
    cell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: 'FFEAF0FB' },
    };
    cell.border = {
      bottom: { style: 'thin', color: { argb: 'FFCBD5E1' } },
    };
  });

  for (const item of params.history) {
    sheet.addRow({
      turn: item.turn,
      name: item.student.name,
      username: item.student.username,
      score: item.score !== null ? item.score : 'Sin nota',
      note: item.note || '—',
      selectedAt: item.selectedAt,
    });
  }

  const graded = params.history.filter((h) => h.score !== null);
  if (graded.length > 0) {
    const avg = graded.reduce((acc, item) => acc + (item.score ?? 0), 0) / graded.length;
    const summaryRow = sheet.addRow({
      turn: '',
      name: 'Promedio de calificaciones registradas',
      username: `${graded.length} evaluados`,
      score: Number(avg.toFixed(2)),
      note: '',
      selectedAt: '',
    });
    summaryRow.font = { bold: true };
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const dateTag = new Date().toISOString().slice(0, 10);
  downloadBlob(blob, `ruleta-${safeSlug(params.subjectName)}-${dateTag}.xlsx`);
}

/**
 * Exporta los equipos generados a un libro Excel multihoja:
 * Hoja 1: Equipos de Trabajo (vista agrupada)
 * Hoja 2: Listado Consolidado (una fila por estudiante)
 */
export async function exportGroupsToExcel(params: {
  subjectName: string;
  cohortName?: string;
  groups: WorkGroup[];
}): Promise<void> {
  const ExcelJS = (await import('exceljs')).default;
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'Aula · d3im3r';
  workbook.created = new Date();

  const summarySheet = workbook.addWorksheet('Equipos de Trabajo');
  summarySheet.columns = [
    { header: 'Equipo', key: 'team', width: 22 },
    { header: 'Integrantes', key: 'count', width: 14 },
    { header: 'Miembros', key: 'members', width: 62 },
  ];

  summarySheet.spliceRows(1, 0, [
    `AULA · EQUIPOS DE TRABAJO (${params.subjectName}${params.cohortName ? ` · ${params.cohortName}` : ''})`,
  ]);
  summarySheet.mergeCells('A1:C1');
  const title1 = summarySheet.getRow(1);
  title1.height = 28;
  title1.font = { bold: true, size: 12, color: { argb: 'FFFFFFFF' } };
  title1.alignment = { vertical: 'middle', horizontal: 'left' };
  title1.getCell(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF14274C' },
  };

  const head1 = summarySheet.getRow(2);
  head1.font = { bold: true, color: { argb: 'FF14274C' } };
  head1.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEAF0FB' } };
  });

  for (const g of params.groups) {
    summarySheet.addRow({
      team: g.name,
      count: g.members.length,
      members: g.members.map((m) => m.name).join(', ') || 'Sin integrantes',
    });
  }

  const listSheet = workbook.addWorksheet('Listado Consolidado');
  listSheet.columns = [
    { header: '#', key: 'index', width: 8 },
    { header: 'Equipo', key: 'team', width: 22 },
    { header: 'Estudiante', key: 'student', width: 34 },
    { header: 'Usuario / ID', key: 'username', width: 26 },
  ];

  listSheet.spliceRows(1, 0, [
    `LISTADO CONSOLIDADO · ${params.subjectName}${params.cohortName ? ` (${params.cohortName})` : ''}`,
  ]);
  listSheet.mergeCells('A1:D1');
  const title2 = listSheet.getRow(1);
  title2.height = 26;
  title2.font = { bold: true, size: 11, color: { argb: 'FFFFFFFF' } };
  title2.alignment = { vertical: 'middle', horizontal: 'left' };
  title2.getCell(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF14274C' },
  };

  const head2 = listSheet.getRow(2);
  head2.font = { bold: true, color: { argb: 'FF14274C' } };
  head2.eachCell((cell) => {
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFEAF0FB' } };
  });

  let idx = 1;
  for (const g of params.groups) {
    for (const member of g.members) {
      listSheet.addRow({
        index: idx++,
        team: g.name,
        student: member.name,
        username: member.username,
      });
    }
  }

  const buffer = await workbook.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const dateTag = new Date().toISOString().slice(0, 10);
  downloadBlob(blob, `grupos-${safeSlug(params.subjectName)}-${dateTag}.xlsx`);
}
