import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';

import { Card, CardContent } from '@/shared/ui/card';
import { fmtNumber, fmtPercent, fmtScore } from '@/shared/lib/format';
import {
  attendanceSymbol,
  gradeValueScore,
  gradeValueText,
} from '@/features/classes/lib/format';
import {
  ATTENDANCE_MIN_PCT,
  attendanceRightFromPct,
  attendanceRightLabel,
  attendanceRightText,
  allowedAbsences,
} from '@/features/classes/lib/risk';
import { evaluationPath } from '@/features/classes/lib/paths';
import type {
  AttendanceAnalysis,
  AttendanceStudentSummary,
} from '@/features/classes/contracts/attendance';
import type {
  PartialAnalysis,
  StudentPartialSummary,
} from '@/features/classes/contracts/gradebook';
import type { PartialEvaluationAnalytics } from '@/features/classes/contracts/analytics';
import type { PartialInfo } from '@/features/classes/contracts/class';

export function StudentGradesCard({
  classId,
  ordinal,
  title,
  partial,
  student,
  info,
  analytics,
}: {
  classId: string;
  ordinal: 1 | 2;
  title: string;
  partial: PartialAnalysis | null;
  student: StudentPartialSummary | null;
  info?: PartialInfo | null;
  analytics?: PartialEvaluationAnalytics | null;
}) {
  if (!partial || !student) {
    return (
      <Card>
        <CardContent className="p-[var(--card-pad)] text-sm text-slate-500">
          {title}: sin notas.
        </CardContent>
      </Card>
    );
  }

  const expected = info?.expected_total ?? partial.class.declared_total ?? 100;
  const hasApplied = partial.evaluations.some((evaluation) => evaluation.applied);
  const hasStudentScores = partial.evaluations.some(
    (evaluation, index) =>
      evaluation.applied && gradeValueScore(student.grades[index]) !== null,
  );
  const closed = info?.status === 'closed';
  const knownPending = analytics
    ? analytics.evaluations.reduce((sum, evaluation, index) => {
        const grade = student.grades[index];
        const pending =
          grade?.status === 'not_recorded' ||
          (evaluation.all_zero && !closed);
        return pending ? sum + evaluation.weight : sum;
      }, 0)
    : null;
  const pending =
    analytics && analytics.pending_weight !== null && knownPending !== null
      ? analytics.pending_weight + knownPending
      : analytics?.pending_weight;
  const observed =
    pending !== null && pending !== undefined
      ? Math.max(0, expected - pending)
      : analytics?.observed_weight;

  return (
    <Card>
      <CardContent className="p-0">
        <div className="border-b border-slate-100 px-[var(--card-pad)] py-3">
          <div className="text-sm font-bold text-slate-900">{title}</div>
          <div className="text-[11px] text-slate-500">
            NP {hasStudentScores ? fmtScore(student.np) : '—'} / {fmtScore(expected)}
            {hasStudentScores &&
              observed !== undefined &&
              observed !== null && (
                <> · {fmtNumber(observed, 0)} evaluados</>
              )}
            {hasStudentScores &&
              pending !== undefined &&
              pending !== null &&
              pending > 0 && (
                <> · {fmtNumber(pending, 0)} pendientes</>
              )}
          </div>
          <div className="text-[11px] text-slate-400">
            {!info
              ? 'Estado no disponible'
              : closed
                ? info.status_reason === 'exam'
                  ? 'Cerrado por examen'
                  : 'Cerrado'
                : 'En curso (sin examen)'}
          </div>
        </div>
        <div className="divide-y divide-slate-100">
          {partial.evaluations.map((evaluation, index) => {
            const grade = student.grades[index];
            const max = evaluation.max_score;
            const applied = evaluation.applied;
            return (
              <Link
                key={evaluation.id}
                to={evaluationPath(classId, evaluation.id, { partial: ordinal })}
                className="flex items-center justify-between gap-2 px-[var(--card-pad)] py-2 transition-colors hover:bg-indigo-50/50 focus:outline-none focus-visible:bg-indigo-50/70"
              >
                <div className="min-w-0">
                  <div className={`truncate text-sm ${applied ? 'text-slate-700' : 'text-slate-500'}`}>
                    {evaluation.name}
                  </div>
                  <div className="text-[10px] text-slate-500">
                    Prom. {fmtNumber(evaluation.average, 1)}
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <div className="text-right">
                    <div className={`text-sm font-bold ${applied ? 'text-slate-800' : 'text-slate-500'}`}>
                      {gradeValueText(grade)}
                    </div>
                    {max !== null && applied && (
                      <div className="text-[10px] text-slate-500">/ {fmtScore(max)}</div>
                    )}
                    {!applied && (
                      <div className="text-[10px] text-amber-700">
                        {evaluation.all_zero
                          ? 'Posiblemente no realizada'
                          : 'Pendiente'}
                      </div>
                    )}
                  </div>
                  <ChevronRight size={14} className="text-slate-300" />
                </div>
              </Link>
            );
          })}
        </div>
        {!closed && (
          <p className="border-t border-slate-100 px-[var(--card-pad)] py-2 text-[11px] text-slate-500">
            {!info
              ? 'El estado del parcial no está disponible en la vista rápida.'
              : hasStudentScores
                ? 'Examen pendiente: el parcial se cierra cuando haya al menos una nota de examen mayor que 0.'
                : hasApplied
                  ? 'Sin notas registradas para este estudiante en el parcial.'
                  : 'Sin evaluaciones aplicadas todavía.'}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export function StudentAttendanceCard({
  title,
  analysis,
  student,
}: {
  title: string;
  analysis: AttendanceAnalysis | null;
  student: AttendanceStudentSummary | null;
}) {
  if (!analysis || !student) {
    return (
      <Card>
        <CardContent className="p-[var(--card-pad)] text-sm text-slate-500">
          {title}: sin datos.
        </CardContent>
      </Card>
    );
  }

  const right = attendanceRightFromPct(student.pct);
  const allowed = allowedAbsences(
    student.present,
    student.absent,
    student.justified,
    student.other,
  );

  return (
    <Card>
      <CardContent className="p-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-[var(--card-pad)] py-3">
          <div>
            <div className="text-sm font-bold text-slate-900">{title}</div>
            <div className="text-[11px] text-slate-500">
              {student.total_sessions} sesiones · mínimo {ATTENDANCE_MIN_PCT}%
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className={`font-mono text-sm font-black ${attendanceRightText(right)}`}>
              {fmtPercent(student.pct, 1)}
            </span>
            <span className={`text-[10px] font-bold uppercase tracking-wide ${attendanceRightText(right)}`}>
              {attendanceRightLabel(right)}
            </span>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 px-[var(--card-pad)] pt-3">
          <MiniCount label="Presente" value={student.present} tone="emerald" />
          <MiniCount label="Ausente" value={student.absent} tone="rose" />
          <MiniCount label="Justificado" value={student.justified} tone="amber" />
        </div>
        <div className="mx-[var(--card-pad)] mt-3 rounded-lg border border-slate-100 bg-slate-50 px-3 py-2 text-xs text-slate-700">
          {student.pct === null
            ? 'Todavía no hay sesiones con asistencia registrada para este parcial.'
            : allowed.remaining >= 0
              ? `Puede faltar a ${allowed.remaining} sesión${allowed.remaining === 1 ? '' : 'es'} más y conservar el ${ATTENDANCE_MIN_PCT}%.`
              : `Superó el límite por ${Math.abs(allowed.remaining)} sesión${Math.abs(allowed.remaining) === 1 ? '' : 'es'}: no conserva el derecho al ${ATTENDANCE_MIN_PCT}%.`}
        </div>
        <div className="mt-3 grid max-h-64 grid-cols-1 gap-0 overflow-auto border-t border-slate-100">
          {analysis.sessions.length === 0 ? (
            <p className="px-[var(--card-pad)] py-3 text-xs text-slate-500">
              No hay sesiones registradas para este parcial.
            </p>
          ) : (
            analysis.sessions.map((session, index) => {
              const state = student.states[index];
              return (
                <div
                  key={`${session.position}-${session.label}`}
                  className="flex items-center justify-between border-b border-slate-50 px-[var(--card-pad)] py-1.5 text-xs last:border-0"
                >
                  <span className="text-slate-600">{session.label}</span>
                  <span
                    className={`font-bold ${
                      state === 'present'
                        ? 'text-emerald-700'
                        : state === 'absent'
                          ? 'text-rose-700'
                          : state === 'justified'
                            ? 'text-amber-700'
                            : 'text-slate-300'
                    }`}
                  >
                    {attendanceSymbol(state) || '—'}
                  </span>
                </div>
              );
            })
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function MiniCount({
  label,
  value,
  tone,
}: {
  label: string;
  value: number;
  tone: 'emerald' | 'rose' | 'amber';
}) {
  const tones = {
    emerald: 'bg-emerald-50 text-emerald-700',
    rose: 'bg-rose-50 text-rose-700',
    amber: 'bg-amber-50 text-amber-700',
  };
  return (
    <div className={`rounded-lg px-2 py-1.5 ${tones[tone]}`}>
      <div className="text-[10px] font-bold uppercase tracking-wider">
        {label}
      </div>
      <div className="text-base font-black">{value}</div>
    </div>
  );
}
