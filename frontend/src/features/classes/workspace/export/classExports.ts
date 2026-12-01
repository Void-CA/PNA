import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

import { saveCsv, savePdf } from '@/shared/lib/fileExport';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';

import type {
  ClassProjection,
  StudentProjection,
} from '@/features/classes/contracts/analytics';
import type { CourseAnalysis } from '@/features/classes/contracts/course';
import {
  classTitle,
  gradeValueText,
  partialLabel,
} from '@/features/classes/lib/format';
import {
  commonRemainingRange,
  fmtProjectionPoints,
  fmtRemainingRange,
  projectionCounts,
  projectionLabel,
  projectionNeedShortLabel,
  projectionRateShortLabel,
  projectionRemainingLabel,
} from '@/features/classes/lib/projection';
import {
  ATTENDANCE_MIN_PCT,
  academicRiskLabel,
  attendanceRightShortLabel,
  courseOutcomeFromFinal,
  courseOutcomeLabel,
} from '@/features/classes/lib/risk';

import {
  addFooter,
  attendanceDetailFor,
  attendancePctFor,
  baseName,
  countAttendanceRisk,
  csvAttendanceSymbol,
  finalAttendanceRight,
  metadataLine,
  phaseAcademicRisk,
  scoreOrEmpty,
} from './helpers';

export async function exportClassCsv(
  course: CourseAnalysis,
  projection: ClassProjection | null = null,
): Promise<boolean> {
  const projected = projectionByCarnet(projection);
  const rows: unknown[][] = [
    [
      'Carnet',
      'Nombre',
      partialLabel(1),
      partialLabel(2),
      course.class.finals_are_definitive ? 'Final' : 'Final provisional',
      'Resultado',
      'Rendimiento final',
      'Proyección',
      'Puntos necesarios',
      'Puntos disponibles',
      'Exigencia',
      `Asistencia · ${partialLabel(1).toLowerCase()}`,
      `Asistencia · ${partialLabel(2).toLowerCase()}`,
      'Derecho a examen',
    ],
    ...course.students.map((student) => {
      const projectedStudent = projected.get(student.carnet);
      return [
        student.carnet,
        student.name,
        scoreOrEmpty(student.np1),
        scoreOrEmpty(student.np2),
        finalScoreOrEmpty(student),
        student.final_is_definitive
          ? courseOutcomeLabel(courseOutcomeFromFinal(student.final_grade))
          : 'Provisional',
        `${academicRiskLabel(student.risk)}${
          student.final_is_definitive ? '' : ' (provisional)'
        }`,
        projectionStatusCell(projectedStudent),
        projectionNeedPointsCell(projectedStudent),
        projectionAvailablePointsCell(projectedStudent),
        projectionRateCell(projectedStudent),
        fmtPercent(attendancePctFor(course, 1, student.carnet), 1),
        fmtPercent(attendancePctFor(course, 2, student.carnet), 1),
        attendanceRightShortLabel(finalAttendanceRight(course, student.carnet)),
      ];
    }),
  ];

  return saveCsv(`${baseName(course)}_final.csv`, rows);
}

export async function exportPartialCsv(
  course: CourseAnalysis,
  ordinal: 1 | 2,
  projection: ClassProjection | null = null,
): Promise<boolean> {
  const partial = ordinal === 1 ? course.partial1 : course.partial2;
  if (!partial) return false;

  const projected = projectionByCarnet(projection);
  const includeProjection = projection !== null;
  const rows: unknown[][] = [
    [
      'Carnet',
      'Nombre',
      ...partial.evaluations.map((evaluation) => evaluation.name),
      'NP',
      'NP oficial',
      'Rendimiento',
      ...(includeProjection
        ? [
            'Proyección',
            'Puntos necesarios',
            'Puntos disponibles',
            'Exigencia',
          ]
        : []),
    ],
    ...partial.students.map((student) => {
      const projectedStudent = projected.get(student.carnet);
      return [
        student.carnet,
        student.name,
        ...partial.evaluations.map((_, index) =>
          gradeValueText(student.grades[index]),
        ),
        fmtScore(student.np),
        scoreOrEmpty(student.official_np),
        academicRiskLabel(phaseAcademicRisk(course, student.carnet, ordinal)),
        ...(includeProjection
          ? [
              projectionStatusCell(projectedStudent),
              projectionNeedPointsCell(projectedStudent),
              projectionAvailablePointsCell(projectedStudent),
              projectionRateCell(projectedStudent),
            ]
          : []),
      ];
    }),
  ];

  return saveCsv(`${baseName(course)}_parcial${ordinal}.csv`, rows);
}

export async function exportAttendanceCsv(
  course: CourseAnalysis,
  ordinal: 1 | 2,
): Promise<boolean> {
  const analysis = ordinal === 1 ? course.attendance1 : course.attendance2;
  if (!analysis) return false;

  const rows: unknown[][] = [
    [
      'Carnet',
      'Nombre',
      ...analysis.sessions.map((session) => session.label),
      '% calculado',
      '% oficial',
      'Derecho a examen',
    ],
    ...analysis.students.map((student) => [
      student.carnet,
      student.name,
      ...student.states.map(csvAttendanceSymbol),
      student.pct === null ? '' : fmtNumber(student.pct, 1),
      student.official_pct === null ? '' : fmtNumber(student.official_pct, 1),
      attendanceRightShortLabel(student.right),
    ]),
  ];

  return saveCsv(`${baseName(course)}_asistencia_parcial${ordinal}.csv`, rows);
}

export async function exportClassPdf(
  course: CourseAnalysis,
  projection: ClassProjection | null = null,
): Promise<boolean> {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const title = classTitle(course.metadata);
  const projected = projectionByCarnet(projection);
  const projectedCounts = projection
    ? projectionCounts(projection.students)
    : null;
  const commonRemaining = projection
    ? commonRemainingRange(projection.students)
    : null;
  const showRemainingColumn = projection !== null && commonRemaining === null;

  doc.setFontSize(18);
  doc.text(`Reporte de clase — ${title}`, 40, 42);
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(metadataLine(course), 40, 60);
  doc.setTextColor(30);

  const provisional = course.class.finals_are_definitive ? '' : ' (provisional)';
  const summary = [
    `Estudiantes: ${course.class.student_count}`,
    `Promedio ${
      course.class.finals_are_definitive ? 'final' : 'acumulado'
    }: ${fmtNumber(course.class.average_final, 1)}${provisional}`,
    `Aprobados${provisional}: ${course.class.approved_count}`,
    `Reprobados${provisional}: ${course.class.failed_count}`,
    `En curso: ${course.class.in_progress_count}`,
    `Sin derecho a examen: ${countAttendanceRisk(course)}`,
  ];
  const projectionSummary = projectedCounts
    ? `Proyección: ${projectedCounts.assured} asegurados · ${projectedCounts.feasible} asequibles · ${projectedCounts.conditional} condicionales · ${projectedCounts.risky} riesgosos · ${projectedCounts.impossible} imposibles${
        projectedCounts.unknown > 0
          ? ` · ${projectedCounts.unknown} sin datos`
          : ''
      }${
        commonRemaining
          ? ` · quedan ${fmtRemainingRange(
              commonRemaining.min,
              commonRemaining.max,
            )} pts en juego`
          : ''
      }`
    : null;
  doc.setFontSize(9);
  doc.text(summary.join('   |   '), 40, 78);
  if (projectionSummary) {
    doc.text(projectionSummary, 40, 92);
  }

  const head = [
    'Carnet',
    'Nombre',
    partialLabel(1),
    partialLabel(2),
    course.class.finals_are_definitive ? 'Final' : 'Final provisional',
    'Resultado',
    'Rendimiento final',
    'Proyección',
    'Necesita',
    ...(showRemainingColumn ? ['Quedan'] : []),
    'Exigencia',
    'Asistencia · primer y segundo parcial',
    'Derecho',
  ];

  autoTable(doc, {
    startY: projectionSummary ? 106 : 94,
    head: [head],
    body: course.students.map((student) => {
      const projectedStudent = projected.get(student.carnet) ?? null;
      return [
        student.carnet,
        student.name,
        scoreOrEmpty(student.np1),
        scoreOrEmpty(student.np2),
        finalScoreOrEmpty(student),
        student.final_is_definitive
          ? courseOutcomeLabel(courseOutcomeFromFinal(student.final_grade))
          : 'Provisional',
        `${academicRiskLabel(student.risk)}${
          student.final_is_definitive ? '' : ' (provisional)'
        }`,
        projectedStudent ? projectionLabel(projectedStudent.status) : '—',
        projectionNeedShortLabel(projectedStudent),
        ...(showRemainingColumn
          ? [projectionRemainingLabel(projectedStudent)]
          : []),
        projectionRateShortLabel(projectedStudent),
        attendanceDetailFor(course, student.carnet),
        attendanceRightShortLabel(finalAttendanceRight(course, student.carnet)),
      ];
    }),
    styles: { fontSize: 7, cellPadding: 3 },
    headStyles: { fillColor: [79, 70, 229], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 40, right: 40 },
  });

  addFooter(doc);
  return savePdf(`${baseName(course)}_final.pdf`, doc);
}

export async function exportAttendancePdf(
  course: CourseAnalysis,
  ordinal: 1 | 2,
): Promise<boolean> {
  const analysis = ordinal === 1 ? course.attendance1 : course.attendance2;
  if (!analysis) return false;

  const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a4' });
  const title = classTitle(course.metadata);

  doc.setFontSize(18);
  doc.text(`Asistencia ${ordinal} — ${title}`, 40, 42);
  doc.setFontSize(10);
  doc.setTextColor(90);
  doc.text(metadataLine(course), 40, 60);
  doc.setTextColor(30);
  doc.setFontSize(9);
  doc.text(
    [
      `Sesiones: ${analysis.class.session_count}`,
      `Realizadas: ${analysis.class.held_sessions}`,
      `Asistencia general: ${fmtPercent(analysis.class.overall_pct, 1)}`,
      `Sin derecho (<${ATTENDANCE_MIN_PCT}%): ${analysis.class.lost_right_count}`,
    ].join('   |   '),
    40,
    78,
  );

  autoTable(doc, {
    startY: 94,
    head: [
      [
        'Estudiante',
        'Presente',
        'Ausente',
        'Justificado',
        'Sin registrar',
        '% calculado',
        '% oficial',
        'Derecho a examen',
      ],
    ],
    body: analysis.students.map((student) => [
      `${student.name}\n${student.carnet}`,
      String(student.present),
      String(student.absent),
      String(student.justified),
      String(student.not_recorded),
      fmtPercent(student.pct, 1),
      fmtPercent(student.official_pct, 1),
      attendanceRightShortLabel(student.right),
    ]),
    styles: { fontSize: 7, cellPadding: 3 },
    headStyles: { fillColor: [13, 148, 136], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
    margin: { left: 40, right: 40 },
  });

  const lastY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 94;
  autoTable(doc, {
    startY: lastY + 20,
    head: [['Sesión', 'Fecha', 'Presentes', 'Ausentes', 'Justificados', 'Sin registrar']],
    body: analysis.sessions.map((session) => [
      session.label,
      session.date ?? '—',
      String(session.present),
      String(session.absent),
      String(session.justified),
      String(session.not_recorded),
    ]),
    styles: { fontSize: 8, cellPadding: 3 },
    headStyles: { fillColor: [79, 70, 229], textColor: 255 },
    margin: { left: 40, right: 40 },
  });

  addFooter(doc);
  return savePdf(`${baseName(course)}_asistencia_parcial${ordinal}.pdf`, doc);
}

function projectionByCarnet(
  projection: ClassProjection | null,
): Map<string, StudentProjection> {
  return new Map(
    (projection?.students ?? []).map((student) => [student.carnet, student]),
  );
}

function projectionStatusCell(student: StudentProjection | undefined): string {
  return student ? projectionLabel(student.status) : '';
}

function projectionNeedPointsCell(
  student: StudentProjection | undefined,
): string {
  return student?.need_remaining !== null &&
    student?.need_remaining !== undefined
    ? fmtProjectionPoints(student.need_remaining)
    : '';
}

function projectionAvailablePointsCell(
  student: StudentProjection | undefined,
): string {
  return student?.remaining_max !== null &&
    student?.remaining_max !== undefined
    ? fmtProjectionPoints(student.remaining_max)
    : '';
}

function projectionRateCell(student: StudentProjection | undefined): string {
  return student ? projectionRateShortLabel(student) : '';
}

function finalScoreOrEmpty(student: CourseAnalysis['students'][number]): string {
  if (student.final_grade === null) return '';
  const value = scoreOrEmpty(student.final_grade);
  return student.final_is_definitive ? value : `${value}*`;
}
