/** Nota mínima del curso. */
export const PASSING_SCORE = 70;
/** Asistencia mínima por parcial para conservar el derecho a examen. */
export const ATTENDANCE_MIN_PCT = 80;

export type AttendanceRight = 'preserved' | 'lost' | 'no_data';

export type CourseOutcome = 'approved' | 'failed' | 'in_progress';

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
