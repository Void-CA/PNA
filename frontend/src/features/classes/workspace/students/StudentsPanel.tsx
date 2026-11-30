import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useDensity } from '@/shared/context/DensityContext';
import { ArrowUpDown, RotateCcw, Search, X } from 'lucide-react';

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
  isAcademicRisk,
  worstAttendanceRight,
  type AcademicRisk,
  type AttendanceRight,
} from '@/features/classes/lib/risk';
import type { CourseAnalysis, CourseStudentSummary } from '@/features/classes/contracts/course';
import type { PartialSelection } from '../../contracts/selection';

interface StudentsPanelProps {
  course: CourseAnalysis;
  partial: PartialSelection;
  onSelect: (carnet: string) => void;
}

type SortKey = 'name' | 'np1' | 'np2' | 'final' | 'risk' | 'attendance';
type RiskFilter = AcademicRisk | 'risk' | 'all';
type AttendanceFilter = AttendanceRight | 'all';
type DeltaFilter = 'up' | 'same' | 'down';

interface StudentRow extends CourseStudentSummary {
  academicRisk: AcademicRisk;
  selectedPct: number | null;
  rangePct: number | null;
  attendanceRight: AttendanceRight;
  attendanceLabel: string;
  attendanceSort: number | null;
}

const SORT_KEYS: SortKey[] = ['name', 'np1', 'np2', 'final', 'risk', 'attendance'];
const RISK_FILTERS: RiskFilter[] = [
  'all',
  'on_track',
  'attention',
  'at_risk',
  'high_risk',
  'no_data',
  'risk',
];
const ATTENDANCE_FILTERS: AttendanceFilter[] = [
  'all',
  'preserved',
  'lost',
  'no_data',
];
const DELTA_FILTERS: DeltaFilter[] = ['up', 'same', 'down'];

const DELTA_LABELS: Record<DeltaFilter, string> = {
  up: 'Mejoraron P1 → P2',
  same: 'Se mantuvieron en P1 → P2',
  down: 'Bajaron en P1 → P2',
};

const RANGE_GROUPS: Record<
  string,
  { label: string; min: number; max: number } | null
> = {
  '0-50': { label: '0–50%', min: 0, max: 50 },
  '50-60': { label: '50–60%', min: 50, max: 60 },
  '60-70': { label: '60–70%', min: 60, max: 70 },
  '70-80': { label: '70–80%', min: 70, max: 80 },
  '80-90': { label: '80–90%', min: 80, max: 90 },
  '90-100': { label: '90–100%', min: 90, max: 100.0001 },
  pass: { label: '≥70', min: 70, max: 100.0001 },
  fail: { label: '<70', min: 0, max: 70 },
  none: null,
};

const RISK_ORDER: Record<AcademicRisk, number> = {
  high_risk: 0,
  at_risk: 1,
  attention: 2,
  no_data: 3,
  on_track: 4,
};

function isOneOf<T extends string>(
  options: readonly T[],
  value: string | null,
): value is T {
  return value !== null && (options as readonly string[]).includes(value);
}

export function StudentsPanel({ course, partial, onSelect }: StudentsPanelProps) {
  const { density } = useDensity();
  const compact = density === 'compact';
  const [search, setSearch] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();

  const riskParam = searchParams.get('risk');
  const riskFilter: RiskFilter = isOneOf(RISK_FILTERS, riskParam)
    ? riskParam
    : 'all';
  const attendanceParam = searchParams.get('attendance');
  const attendanceFilter: AttendanceFilter = isOneOf(
    ATTENDANCE_FILTERS,
    attendanceParam,
  )
    ? attendanceParam
    : 'all';
  const sortParam = searchParams.get('sort');
  const sort: { key: SortKey; direction: 'asc' | 'desc' } = {
    key: isOneOf(SORT_KEYS, sortParam) ? sortParam : 'final',
    direction: searchParams.get('dir') === 'asc' ? 'asc' : 'desc',
  };
  const rangeKeyParam = searchParams.get('range');
  const rangeKey =
    rangeKeyParam &&
    Object.prototype.hasOwnProperty.call(RANGE_GROUPS, rangeKeyParam)
      ? rangeKeyParam
      : null;
  const range = rangeKey ? RANGE_GROUPS[rangeKey] : null;
  const deltaParam = searchParams.get('delta');
  const deltaFilter: DeltaFilter | null = isOneOf(DELTA_FILTERS, deltaParam)
    ? deltaParam
    : null;

  const updateParams = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(updates)) {
      if (value === null || value === 'all') next.delete(key);
      else next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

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

      const declaredTotal = partialAnalysis?.class.declared_total ?? 0;
      const rangePct =
        partialStudent && declaredTotal > 0
          ? (partialStudent.np / declaredTotal) * 100
          : null;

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
        rangePct,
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
        riskFilter === 'all' ||
        (riskFilter === 'risk'
          ? isAcademicRisk(student.academicRisk)
          : student.academicRisk === riskFilter);
      const matchesAttendance =
        attendanceFilter === 'all' ||
        student.attendanceRight === attendanceFilter;

      const rangeValue =
        partial === 'final' ? student.final_grade : student.rangePct;
      let matchesRange = true;
      if (rangeKey === 'none') {
        matchesRange = rangeValue === null;
      } else if (range) {
        matchesRange =
          rangeValue !== null &&
          rangeValue >= range.min &&
          rangeValue < range.max;
      }

      let matchesDelta = true;
      if (deltaFilter) {
        const delta =
          student.np1 !== null && student.np2 !== null
            ? student.np2 - student.np1
            : null;
        matchesDelta =
          delta !== null &&
          (deltaFilter === 'up'
            ? delta > 0
            : deltaFilter === 'same'
              ? delta === 0
              : delta < 0);
      }

      return (
        matchesSearch &&
        matchesRisk &&
        matchesAttendance &&
        matchesRange &&
        matchesDelta
      );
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
  }, [rows, search, riskFilter, attendanceFilter, sort.key, sort.direction, rangeKey, range, deltaFilter, partial]);

  const showNeeded =
    !compact &&
    partial === 1 &&
    course.students.some((student) => student.np1 !== null && student.np2 === null);
  const hasFilters =
    search.trim().length > 0 ||
    riskFilter !== 'all' ||
    attendanceFilter !== 'all' ||
    rangeKey !== null ||
    deltaFilter !== null;

  const rangeChipLabel =
    rangeKey === 'none'
      ? 'Sin nota final'
      : rangeKey === 'pass'
        ? 'Nota final ≥70'
        : rangeKey === 'fail'
          ? 'Nota final <70'
          : `${partial === 'final' ? 'Nota final' : 'Avance'} ${range?.label ?? ''}`;

  const handleSort = (key: SortKey) => {
    const direction =
      sort.key === key && sort.direction === 'desc' ? 'asc' : 'desc';
    updateParams({ sort: key, dir: direction });
  };

  const resetFilters = () => {
    setSearch('');
    const next = new URLSearchParams(searchParams);
    ['risk', 'attendance', 'sort', 'dir', 'range', 'delta'].forEach((key) =>
      next.delete(key),
    );
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 xl:flex-row xl:items-end xl:justify-between">
        <h2 className="text-xl font-black text-slate-900">Estudiantes</h2>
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
            onChange={(event) =>
              updateParams({ risk: event.target.value as RiskFilter })
            }
            aria-label="Filtrar por riesgo académico"
            className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">Riesgo: todos</option>
            <option value="risk">En riesgo (cualquiera)</option>
            <option value="on_track">Al día</option>
            <option value="attention">Atención</option>
            <option value="at_risk">En riesgo</option>
            <option value="high_risk">Riesgo alto</option>
            <option value="no_data">Sin datos</option>
          </select>
          <select
            value={attendanceFilter}
            onChange={(event) =>
              updateParams({
                attendance: event.target.value as AttendanceFilter,
              })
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

      {(rangeKey !== null || deltaFilter !== null) && (
        <div className="flex flex-wrap items-center gap-2">
          {rangeKey !== null && (
            <FilterChip
              label={rangeChipLabel}
              onClear={() => updateParams({ range: null })}
            />
          )}
          {deltaFilter !== null && (
            <FilterChip
              label={DELTA_LABELS[deltaFilter]}
              onClear={() => updateParams({ delta: null })}
            />
          )}
        </div>
      )}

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

function FilterChip({
  label,
  onClear,
}: {
  label: string;
  onClear: () => void;
}) {
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-700">
      {label}
      <button
        type="button"
        onClick={onClear}
        aria-label={`Quitar filtro ${label}`}
        className="rounded-full p-0.5 transition-colors hover:bg-indigo-100"
      >
        <X size={11} />
      </button>
    </span>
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
