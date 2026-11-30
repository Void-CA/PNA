import { Link } from 'react-router-dom';
import { Check, Trash2, X } from 'lucide-react';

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
  type UnifiedStudent,
} from './attendanceStats';
import { IconButton } from './AttendanceUi';

export function MatrixView({
  classId,
  partial,
  sessions,
  sessionStats,
  students,
  canEdit,
  saving,
  onCycle,
  onBulk,
  onRemoveSession,
}: {
  classId: string;
  partial: 1 | 2;
  sessions: UnifiedSession[];
  sessionStats: SessionStat[];
  students: StudentStat[];
  canEdit: boolean;
  saving: boolean;
  onCycle: (
    session: UnifiedSession,
    student: UnifiedStudent,
    index: number,
  ) => void;
  onBulk: (session: UnifiedSession, state: 'present' | 'absent') => void;
  onRemoveSession: (session: UnifiedSession) => void;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Matriz de asistencia</CardTitle>
        <p className="text-xs text-slate-500">
          {canEdit
            ? 'Haz clic en una celda para cambiar: presente → ausente → justificado → sin registrar.'
            : 'Vista de solo lectura para el chequeo rápido.'}{' '}
          ✓ presente · ✕ ausente · J justificado · — sin registrar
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
                      key={session.id ?? `${session.position}-${session.label}`}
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
                      {canEdit && session.id && (
                        <div className="flex items-center justify-center gap-0.5 mt-1">
                          <IconButton
                            title="Marcar todos presentes"
                            onClick={() => onBulk(session, 'present')}
                          >
                            <Check size={11} />
                          </IconButton>
                          <IconButton
                            title="Marcar todos ausentes"
                            onClick={() => onBulk(session, 'absent')}
                          >
                            <X size={11} />
                          </IconButton>
                          <IconButton
                            title="Eliminar sesión"
                            onClick={() => onRemoveSession(session)}
                            danger
                          >
                            <Trash2 size={11} />
                          </IconButton>
                        </div>
                      )}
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
                    const editableCell =
                      canEdit && !!session.id && !!student.enrollmentId && !saving;
                    return (
                      <td
                        key={session.id ?? `${session.position}-${session.label}`}
                        className="px-1 py-1 text-center border-b border-slate-100"
                      >
                        <button
                          disabled={!editableCell}
                          onClick={() => onCycle(session, student, index)}
                          title={
                            editableCell
                              ? 'Cambiar estado de asistencia'
                              : 'Solo lectura'
                          }
                          className={`h-7 w-7 rounded-md font-bold text-sm transition-colors ${
                            stateClass(state)
                          } ${editableCell ? 'hover:ring-2 hover:ring-indigo-300 cursor-pointer' : 'cursor-default'}`}
                        >
                          {attendanceSymbol(state) || '—'}
                        </button>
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
