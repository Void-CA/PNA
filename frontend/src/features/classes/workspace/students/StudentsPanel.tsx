import { useMemo, useState } from 'react';
import { useDensity } from '@/shared/context/DensityContext';
import { ArrowUpDown, Search } from 'lucide-react';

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
import { needsLabel, statusLabel, statusVariant } from '@/features/classes/lib/format';
import type { CourseAnalysis, CourseStudentSummary } from '@/features/classes/domain/course';

interface StudentsPanelProps {
  course: CourseAnalysis;
  onSelect: (carnet: string) => void;
}

type SortKey = 'name' | 'np1' | 'np2' | 'final' | 'attendance';

export function StudentsPanel({ course, onSelect }: StudentsPanelProps) {
  const { density } = useDensity();
  const compact = density === 'compact';
  const showNeeded = !compact && course.students.some((student) => student.np1 !== null && student.np2 === null);
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<{ key: SortKey; direction: 'asc' | 'desc' }>({
    key: 'final',
    direction: 'desc',
  });

  const students = useMemo(() => {
    const term = search.trim().toLowerCase();
    const filtered = course.students.filter(
      (student) =>
        !term ||
        student.name.toLowerCase().includes(term) ||
        student.carnet.toLowerCase().includes(term),
    );

    return [...filtered].sort((a, b) => {
      const direction = sort.direction === 'asc' ? 1 : -1;
      switch (sort.key) {
        case 'name':
          return a.name.localeCompare(b.name) * direction;
        case 'np1':
          return ((a.np1 ?? -1) - (b.np1 ?? -1)) * direction;
        case 'np2':
          return ((a.np2 ?? -1) - (b.np2 ?? -1)) * direction;
        case 'attendance':
          return ((a.attendance_pct ?? -1) - (b.attendance_pct ?? -1)) * direction;
        case 'final':
        default:
          return ((a.final_grade ?? -1) - (b.final_grade ?? -1)) * direction;
      }
    });
  }, [course.students, search, sort]);

  const handleSort = (key: SortKey) => {
    setSort((current) => ({
      key,
      direction:
        current.key === key && current.direction === 'desc' ? 'asc' : 'desc',
    }));
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h2 className="text-xl font-black text-slate-900">Estudiantes</h2>
          <p className="text-sm text-slate-500">
            {course.class.student_count} inscritos · nota final = (NP1 + NP2) / 2
          </p>
        </div>
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 h-4 w-4" />
          <input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Buscar por nombre o carnet..."
            className="w-72 pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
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
              <TableHead
                className="text-center cursor-pointer"
                onClick={() => handleSort('attendance')}
              >
                <SortButton label="Asist." onClick={() => handleSort('attendance')} center />
              </TableHead>
              <TableHead className="text-right">Estado</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {students.map((student) => (
              <StudentRow
                key={student.carnet}
                student={student}
                compact={compact}
                showNeeded={showNeeded}
                onClick={() => onSelect(student.carnet)}
              />
            ))}
          </TableBody>
        </Table>
      </div>

      {students.length === 0 && (
        <div className="text-center text-sm text-slate-500 py-8">
          No hay estudiantes que coincidan con la búsqueda.
        </div>
      )}
    </div>
  );
}

function StudentRow({
  student,
  compact,
  showNeeded,
  onClick,
}: {
  student: CourseStudentSummary;
  compact: boolean;
  showNeeded: boolean;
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
      </TableCell>
      {showNeeded && (
        <TableCell className="text-center text-xs text-slate-500">
          {student.np1 !== null && student.np2 === null
            ? needsLabel(student.points_needed_in_p2)
            : '—'}
        </TableCell>
      )}
      <TableCell className="text-center font-mono text-xs">
        {fmtPercent(student.attendance_pct, 1)}
      </TableCell>
      <TableCell className="text-right">
        <Badge variant={statusVariant(student.status)}>
          {statusLabel(student.status)}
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
