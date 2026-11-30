import { Link } from 'react-router-dom';

import { Card, CardContent, CardHeader, CardTitle } from '@/shared/ui/card';
import { fmtPercent } from '@/shared/lib/format';
import { attendanceSymbol } from '@/features/classes/lib/format';
import { ATTENDANCE_MIN_PCT } from '@/features/classes/lib/risk';
import { studentPath } from '@/features/classes/lib/paths';

import {
  stateClass,
  type SessionStat,
  type StudentStat,
  type UnifiedSession,
} from './attendanceStats';

export function MatrixView({
  classId,
  partial,
  sessions,
  sessionStats,
  students,
}: {
  classId: string;
  partial: 1 | 2;
  sessions: UnifiedSession[];
  sessionStats: SessionStat[];
  students: StudentStat[];
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Matriz de asistencia</CardTitle>
        <p className="text-xs text-slate-500">
          Vista de solo lectura de las asistencias importadas. ✓ presente · ✕
          ausente · J justificado · — sin registrar
        </p>
      </CardHeader>
      <CardContent className="p-0">
        <div className="overflow-auto max-h-[640px]">
          <table className="w-full text-xs border-collapse">
            <thead className="sticky top-0 z-20 bg-white shadow-sm">
              <tr>
                <th className="sticky left-0 z-30 bg-white text-left px-4 py-2 font-bold text-slate-600 min-w-[220px] border-b border-slate-200">
                  Estudiante
                </th>
                {sessions.map((session, index) => {
                  const stats = sessionStats[index];
                  return (
                    <th
                      key={`${session.position}-${session.label}`}
                      className="px-2 py-1.5 text-center font-semibold text-slate-500 border-b border-slate-200 min-w-[86px] align-top"
                    >
                      <div className="whitespace-nowrap text-slate-700">
                        {session.label}
                      </div>
                      <div className="text-[10px] text-slate-500 font-normal">
                        {session.date ?? '—'}
                      </div>
                      <div className="text-[10px] font-normal mt-0.5">
                        <span className="text-emerald-700">{stats.present}</span>
                        <span className="text-slate-300"> / </span>
                        <span className="text-rose-700">{stats.absent}</span>
                        <span className="text-slate-300"> / </span>
                        <span className="text-amber-700">{stats.justified}</span>
                      </div>
                    </th>
                  );
                })}
                <th className="px-3 py-2 text-right font-bold text-slate-600 border-b border-slate-200">
                  %
                </th>
              </tr>
            </thead>
            <tbody>
              {students.map((student) => (
                <tr key={student.carnet} className="hover:bg-slate-50/70">
                  <td className="sticky left-0 z-10 bg-white px-4 py-2 border-b border-slate-100">
                    <Link
                      to={studentPath(classId, student.carnet, { partial })}
                      className="block max-w-[200px] truncate font-semibold text-slate-800 transition-colors hover:text-indigo-700 hover:underline"
                    >
                      {student.name}
                    </Link>
                    <div className="text-[10px] text-slate-500 font-mono">
                      {student.carnet}
                    </div>
                  </td>
                  {sessions.map((session, index) => {
                    const state = student.states[index] ?? 'not_recorded';
                    return (
                      <td
                        key={`${session.position}-${session.label}`}
                        className="px-1 py-1 text-center border-b border-slate-100"
                      >
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-md text-sm font-bold ${stateClass(state)}`}
                        >
                          {attendanceSymbol(state) || '—'}
                        </span>
                      </td>
                    );
                  })}
                  <td className="px-3 py-2 text-right font-mono font-bold border-b border-slate-100">
                    <span
                      className={
                        student.pct !== null && student.pct < ATTENDANCE_MIN_PCT
                          ? 'text-rose-700'
                          : 'text-emerald-700'
                      }
                    >
                      {fmtPercent(student.pct, 0)}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}
