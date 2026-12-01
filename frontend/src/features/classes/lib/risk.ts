/** Nota mínima del curso y de cada banda de riesgo académico. */
export const PASSING_SCORE = 70;
/** Asistencia mínima por parcial para conservar el derecho a examen. */
export const ATTENDANCE_MIN_PCT = 80;

export type AcademicRisk =
  | 'on_track'
  | 'attention'
  | 'at_risk'
  | 'high_risk'
  | 'no_data';

export type AttendanceRight = 'preserved' | 'lost' | 'no_data';

export type CourseOutcome = 'approved' | 'failed' | 'in_progress';

/** Base usada para clasificar el riesgo académico. */
export type AcademicRiskBasis = 'partial' | 'final';

/** Indica si el riesgo mostrado se calculó con la nota final o con el parcial. */
export function academicRiskBasisForPhase(
  phase: 1 | 2 | 'final',
  finalGrade: number | null | undefined,
): AcademicRiskBasis | null {
  if (phase === 1) return 'partial';
  if (phase === 'final') return finalGrade === null || finalGrade === undefined ? null : 'final';
  return finalGrade === null || finalGrade === undefined ? 'partial' : 'final';
}

export function isAcademicRisk(risk: AcademicRisk): boolean {
  return risk === 'attention' || risk === 'at_risk' || risk === 'high_risk';
}

export function academicRiskLabel(risk: AcademicRisk): string {
  switch (risk) {
    case 'on_track':
      return 'Al día';
    case 'attention':
      return 'Atención';
    case 'at_risk':
      return 'En riesgo';
    case 'high_risk':
      return 'Riesgo alto';
    case 'no_data':
      return 'Sin datos';
  }
}

export function academicRiskHint(risk: AcademicRisk): string {
  switch (risk) {
    case 'on_track':
      return '70% o más';
    case 'attention':
      return 'entre 60% y 69%';
    case 'at_risk':
      return 'entre 50% y 59%';
    case 'high_risk':
      return 'menos de 50%';
    case 'no_data':
      return 'sin notas aplicadas';
  }
}

export function academicRiskClass(risk: AcademicRisk): string {
  switch (risk) {
    case 'on_track':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'attention':
      return 'border-amber-200 bg-amber-50 text-amber-700';
    case 'at_risk':
      return 'border-orange-200 bg-orange-50 text-orange-700';
    case 'high_risk':
      return 'border-rose-200 bg-rose-50 text-rose-700';
    case 'no_data':
      return 'border-slate-200 bg-slate-50 text-slate-500';
  }
}

export function academicRiskText(risk: AcademicRisk): string {
  switch (risk) {
    case 'on_track':
      return 'text-emerald-700';
    case 'attention':
      return 'text-amber-700';
    case 'at_risk':
      return 'text-orange-700';
    case 'high_risk':
      return 'text-rose-700';
    case 'no_data':
      return 'text-slate-500';
  }
}

export function allowedAbsences(
  present: number,
  absent: number,
  justified: number,
  other: number,
): { allowed: number; remaining: number; current: number } {
  const recorded = present + absent + justified + other;
  const allowed = Math.floor(recorded * ((100 - ATTENDANCE_MIN_PCT) / 100));
  const current = absent + justified + other;
  return { allowed, remaining: allowed - current, current };
}

export function isAttendanceRisk(right: AttendanceRight): boolean {
  return right === 'lost';
}

export function attendanceRightLabel(right: AttendanceRight): string {
  switch (right) {
    case 'preserved':
      return 'Conserva derecho';
    case 'lost':
      return 'Sin derecho';
    case 'no_data':
      return 'Sin datos';
  }
}

export function attendanceRightShortLabel(right: AttendanceRight): string {
  switch (right) {
    case 'preserved':
      return 'Conserva';
    case 'lost':
      return 'Sin derecho';
    case 'no_data':
      return 'Sin datos';
  }
}

export function attendanceRightClass(right: AttendanceRight): string {
  switch (right) {
    case 'preserved':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'lost':
      return 'border-rose-200 bg-rose-50 text-rose-700';
    case 'no_data':
      return 'border-slate-200 bg-slate-50 text-slate-500';
  }
}

export function attendanceRightText(right: AttendanceRight): string {
  switch (right) {
    case 'preserved':
      return 'text-emerald-700';
    case 'lost':
      return 'text-rose-700';
    case 'no_data':
      return 'text-slate-500';
  }
}

export function courseOutcomeFromFinal(
  finalGrade: number | null | undefined,
): CourseOutcome {
  if (finalGrade === null || finalGrade === undefined) return 'in_progress';
  return finalGrade >= PASSING_SCORE ? 'approved' : 'failed';
}

export function courseOutcomeLabel(outcome: CourseOutcome): string {
  switch (outcome) {
    case 'approved':
      return 'Aprobado';
    case 'failed':
      return 'Reprobado';
    case 'in_progress':
      return 'En curso';
  }
}

export function courseOutcomeClass(outcome: CourseOutcome): string {
  switch (outcome) {
    case 'approved':
      return 'border-emerald-200 bg-emerald-50 text-emerald-700';
    case 'failed':
      return 'border-rose-200 bg-rose-50 text-rose-700';
    case 'in_progress':
      return 'border-slate-200 bg-slate-50 text-slate-500';
  }
}
