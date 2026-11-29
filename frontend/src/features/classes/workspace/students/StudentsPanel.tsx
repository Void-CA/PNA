import { useMemo, useState } from 'react';
import { useDensity } from '@/shared/context/DensityContext';
import { ArrowUpDown, RotateCcw, Search } from 'lucide-react';

import { Badge } from '@/shared/ui/badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/shared/ui/table';
import { fmtPercent, fmtScore } from '@/shared/lib/format';
import { needsLabel } from '@/features/classes/lib/format';
import {
  academicRiskClass,
  academicRiskForPhase,
  academicRiskLabel,
  attendanceRightClass,
  attendanceRightFromPct,
  attendanceRightShortLabel,
  courseOutcomeFromFinal,
  courseOutcomeLabel,
  worstAttendanceRight,
  type AcademicRisk,
  type AttendanceRight,
} from '@/features/classes/lib/risk';
import type { CourseAnalysis, CourseStudentSummary } from '@/features/classes/domain/course';
import type { PartialSelection } from '../../types';

interface StudentsPanelProps {
  course: CourseAnalysis;
  partial: PartialSelection;
  onSelect: (carnet: string) => void;
}

type SortKey = 'name' | 'np1' | 'np2' | 'final' | 'risk' | 'attendance';
type RiskFilter = AcademicRisk | 'all';
type AttendanceFilter = AttendanceRight | 'all';

interface StudentRow extends CourseStudentSummary {
  academicRisk: AcademicRisk;
  selectedPct: number | null;
  attendanceRight: AttendanceRight;
  attendanceLabel: string;
  attendanceSort: number | null;
}

const RISK_ORDER: Record<AcademicRisk, number> = {
  high_risk: 0,
  at_risk: 1,
  attention: 2,
  no_data: 3,
  on_track: 4,
};

export function StudentsPanel({ course, partial, onSelect }: StudentsPanelProps) {
  const { density } = useDensity();
  const compact = density === 'compact';
  const [search, setSearch] = useState('');
  const [riskFilter, setRiskFilter] = useState<RiskFilter>('all');
  const [attendanceFilter, setAttendanceFilter] = useState<AttendanceFilter>('all');
  const [sort, setSort] = useState<{ key: SortKey; direction: 'asc' | 'desc' }>({
    key: 'final',
    direction: 'desc',
  });

  const partialAnalysis =
    partial === 1 ? course.partial1 : partial === 2 ? course.partial2 : null;
  const attendanceAnalysis =
    partial === 1 ? course.attendance1 : partial === 2 ? course.attendance2 : null;

  const rows = useMemo<StudentRow[]>(() => {
    const p1Pct = new Map(
      (course.attendance1?.students ?? []).map((student) => [
        student.carnet,
        student.pct,
      ]),
    );
    const p2Pct = new Map(
      (course.attendance2?.students ?? []).map((student) => [
        student.carnet,
        student.pct,
      ]),
    );
    const partialStudents = new Map(
      (partialAnalysis?.students ?? []).map((student) => [student.carnet, student]),
    );
    const selectedAttendance = new Map(
      (attendanceAnalysis?.students ?? []).map((student) => [
        student.carnet,
        student.pct,
      ]),
    );

    return course.students.map((student) => {
      const partialStudent = partialStudents.get(student.carnet) ?? null;
      const partialPercent =
        partialStudent && partialStudent.status !== 'InProgress'
          ? partialStudent.progress_pct
          : null;
      const academicRisk = academicRiskForPhase(
        partial,
        partialPercent,
        student.final_grade,
      );

      const first = p1Pct.get(student.carnet) ?? null;
      const second = p2Pct.get(student.carnet) ?? null;
      const selectedPct =
        partial === 'final' ? null : (selectedAttendance.get(student.carnet) ?? null);
      const attendanceRight =
        partial === 'final'
          ? worstAttendanceRight([first, second])
          : attendanceRightFromPct(selectedPct);
      const attendanceLabel =
        partial === 'final'
          ? [
              first !== null ? `P1 ${fmtPercent(first, 0)}` : null,
              second !== null ? `P2 ${fmtPercent(second, 0)}` : null,
            ]
              .filter(Boolean)
              .join(' · ') || 'Sin datos'
          : fmtPercent(selectedPct, 1);

      const known = [first, second].filter(
        (value): value is number => value !== null,
      );
      const attendanceSort =
        partial === 'final'
          ? known.length > 0
            ? Math.min(...known)
            : null
          : selectedPct;

      return {
        ...student,
        academicRisk,
        selectedPct,
        attendanceRight,
        attendanceLabel,
        attendanceSort,
      };
    });
  }, [course.students, course.attendance1, course.attendance2, partial, partialAnalysis, attendanceAnalysis]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    const result = rows.filter((student) => {
      const matchesSearch =
        !term ||
        student.name.toLowerCase().includes(term) ||
        student.carnet.toLowerCase().includes(term);
      const matchesRisk =
        riskFilter === 'all' || student.academicRisk === riskFilter;
      const matchesAttendance =
        attendanceFilter === 'all' ||
        student.attendanceRight === attendanceFilter;
      return matchesSearch && matchesRisk && matchesAttendance;
    });

    return [...result].sort((a, b) => {
      const direction = sort.direction === 'asc' ? 1 : -1;
      switch (sort.key) {
        case 'name':
          return a.name.localeCompare(b.name) * direction;
        case 'np1':
          return ((a.np1 ?? -1) - (b.np1 ?? -1)) * direction;
        case 'np2':
          return ((a.np2 ?? -1) - (b.np2 ?? -1)) * direction;
        case 'risk':
          return ((RISK_ORDER[a.academicRisk] ?? 9) - (RISK_ORDER[b.academicRisk] ?? 9)) * direction;
        case 'attendance':
          return ((a.attendanceSort ?? -1) - (b.attendanceSort ?? -1)) * direction;
        case 'final':
        default:
          return ((a.final_grade ?? -1) - (b.final_grade ?? -1)) * direction;
      }
    });
  }, [rows, search, riskFilter, attendanceFilter, sort]);

  const showNeeded =
    !compact &&
    partial === 1 &&
    course.students.some((student) => student.np1 !== null && student.np2 === null);
  const hasFilters =
    search.trim().length > 0 ||
    riskFilter !== 'all' ||
    attendanceFilter !== 'all';

  const handleSort = (key: SortKey) => {
    setSort((current) => ({
      key,
      direction:
        current.key === key && current.direction === 'desc' ? 'asc' : 'desc',
    }));
  };

  const resetFilters = () => {
    setSearch('');
    setRiskFilter('all');
    setAttendanceFilter('all');
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <div>
          <h2 className="text-xl font-black text-slate-900">Estudiantes</h2>
          <p className="text-sm text-slate-500">
            {course.class.student_count} inscritos · nota final = (NP1 + NP2) / 2 ·{' '}
            {partial === 'final'
              ? 'riesgo final'
              : partial === 1
                ? 'riesgo del parcial 1'
                : 'riesgo acumulado (nota final)'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
            <input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Buscar por nombre o carnet..."
              className="w-64 pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>
          <select
            value={riskFilter}
            onChange={(event) => setRiskFilter(event.target.value as RiskFilter)}
            aria-label="Filtrar por riesgo académico"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Riesgo: todos</option>
            <option value="on_track">Al día</option>
            <option value="attention">Atención</option>
            <option value="at_risk">En riesgo</option>
            <option value="high_risk">Riesgo alto</option>
            <option value="no_data">Sin datos</option>
          </select>
          <select
            value={attendanceFilter}
            onChange={(event) =>
              setAttendanceFilter(event.target.value as AttendanceFilter)
            }
            aria-label="Filtrar por derecho a examen"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Asistencia: todos</option>
            <option value="preserved">Conserva derecho</option>
            <option value="lost">Sin derecho</option>
            <option value="no_data">Sin datos</option>
          </select>
          {hasFilters && (
            <button
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-indigo-700"
            >
              <RotateCcw size={12} /> Limpiar
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
        <span className="font-semibold text-slate-700">
          {filtered.length} de {course.class.student_count}
        </span>
        <span>·</span>
        <span>
          Riesgo académico:{' '}
          {rows.filter((student) => student.academicRisk === 'attention').length}{' '}
          atención,{' '}
          {rows.filter((student) => student.academicRisk === 'at_risk').length} en
          riesgo,{' '}
          {rows.filter((student) => student.academicRisk === 'high_risk').length} alto
        </span>
        <span>·</span>
        <span>
          Sin derecho a examen:{' '}
          {rows.filter((student) => student.attendanceRight === 'lost').length}
        </span>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-sm">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-32">Carnet</TableHead>
              <TableHead>
                <SortButton label="Nombre" onClick={() => handleSort('name')} />
              </TableHead>
              {!compact && (
                <>
                  <TableHead className="text-center cursor-pointer" onClick={() => handleSort('np1')}>
                    <SortButton label="P1" onClick={() => handleSort('np1')} center />
                  </TableHead>
                  <TableHead className="text-center cursor-pointer" onClick={() => handleSort('np2')}>
                    <SortButton label="P2" onClick={() => handleSort('np2')} center />
                  </TableHead>
                </>
              )}
              <TableHead className="text-center cursor-pointer" onClick={() => handleSort('final')}>
                <SortButton label="Final" onClick={() => handleSort('final')} center />
              </TableHead>
              {showNeeded && <TableHead className="text-center">Para P2</TableHead>}
              <TableHead className="text-center cursor-pointer" onClick={() => handleSort('risk')}>
                <SortButton
                  label={
                    partial === 'final'
                      ? 'Riesgo final'
                      : partial === 1
                        ? 'Riesgo P1'
                        : 'Riesgo acumulado'
                  }
                  onClick={() => handleSort('risk')}
                  center
                />
              </TableHead>
              <TableHead
                className="text-center cursor-pointer"
                onClick={() => handleSort('attendance')}
              >
                <SortButton
                  label={partial === 'final' ? 'Asistencia P1 / P2' : `Asist. P${partial}`}
                  onClick={() => handleSort('attendance')}
                  center
                />
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((student) => (
              <StudentRowView
                key={student.carnet}
                student={student}
                compact={compact}
                showNeeded={showNeeded}
                finalView={partial === 'final'}
                onClick={() => onSelect(student.carnet)}
              />
            ))}
          </TableBody>
        </Table>
      </div>

      {filtered.length === 0 && (
        <div className="text-center text-sm text-slate-500 py-8">
          No hay estudiantes que coincidan con la búsqueda o los filtros.
        </div>
      )}
    </div>
  );
}

function StudentRowView({
  student,
  compact,
  showNeeded,
  finalView,
  onClick,
}: {
  student: StudentRow;
  compact: boolean;
  showNeeded: boolean;
  finalView: boolean;
  onClick: () => void;
}) {
  return (
    <TableRow className="cursor-pointer hover:bg-indigo-50/40" onClick={onClick}>
      <TableCell className="font-mono text-xs text-slate-500">{student.carnet}</TableCell>
      <TableCell className="font-semibold text-slate-800">{student.name}</TableCell>
      {!compact && (
        <>
          <TableCell className="text-center font-mono">{fmtScore(student.np1)}</TableCell>
          <TableCell className="text-center font-mono">{fmtScore(student.np2)}</TableCell>
        </>
      )}
      <TableCell className="text-center">
        <span
          className={`font-black ${
            student.final_grade === null
              ? 'text-slate-300'
              : student.final_grade >= 70
                ? 'text-emerald-700'
                : 'text-rose-700'
          }`}
        >
          {fmtScore(student.final_grade)}
        </span>
        {student.final_grade !== null && (
          <div
            className={`text-[9px] font-bold uppercase tracking-wide ${
              student.final_grade >= 70 ? 'text-emerald-600' : 'text-rose-600'
            }`}
          >
            {courseOutcomeLabel(courseOutcomeFromFinal(student.final_grade))}
          </div>
        )}
      </TableCell>
      {showNeeded && (
        <TableCell className="text-center text-xs text-slate-500">
          {student.np1 !== null && student.np2 === null
            ? needsLabel(student.points_needed_in_p2)
            : '—'}
        </TableCell>
      )}
      <TableCell className="text-center">
        <Badge
          variant="outline"
          className={academicRiskClass(student.academicRisk)}
        >
          {academicRiskLabel(student.academicRisk)}
        </Badge>
      </TableCell>
      <TableCell className="text-center">
        <div className={`font-mono text-xs font-bold ${finalView ? 'text-[11px]' : ''}`}>
          {student.attendanceLabel}
        </div>
        <Badge
          variant="outline"
          className={`mt-1 ${attendanceRightClass(student.attendanceRight)}`}
        >
          {attendanceRightShortLabel(student.attendanceRight)}
        </Badge>
      </TableCell>
    </TableRow>
  );
}

function SortButton({
  label,
  onClick,
  center = false,
}: {
  label: string;
  onClick: () => void;
  center?: boolean;
}) {
  return (
    <button
      onClick={(event) => {
        event.stopPropagation();
        onClick();
      }}
      className={`flex items-center gap-1 text-[11px] font-bold uppercase tracking-wider text-slate-500 hover:text-slate-900 ${
        center ? 'justify-center w-full' : ''
      }`}
    >
      {label} <ArrowUpDown size={11} />
    </button>
  );
}
