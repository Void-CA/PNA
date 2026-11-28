import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  BookOpen,
  CalendarCheck,
  ClipboardList,
  FolderOpen,
  Loader2,
  Save,
  Trash2,
  Users,
} from 'lucide-react';

import { Badge } from '../ui/badge';
import { Button } from '../ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../ui/tabs';
import { ClassOverview } from './ClassOverview';
import { StudentsPanel } from './StudentsPanel';
import { EvaluationsPanel } from './EvaluationsPanel';
import { AttendancePanel } from './AttendancePanel';
import { ImportsPanel } from './ImportsPanel';
import { StudentDetailSheet } from './StudentDetailSheet';
import { EvaluationDetailSheet } from './EvaluationDetailSheet';
import { ExportMenu } from './ExportMenu';
import { api } from '../../services/api';
import { classTitle, fmtNumber, fmtScore } from '../../lib/format';
import type {
  ClassDetail,
  ClassMetadata,
  CourseAnalysis,
  EvaluationSummary,
  ImportAssignment,
} from '../../types/domain';

type PartialSelection = 1 | 2 | 'final';
type ClassTab = 'overview' | 'students' | 'evaluations' | 'attendance' | 'imports';

interface ClassViewProps {
  classGroupId: number | null;
  quickCourse?: CourseAnalysis;
  quickMetadata?: ClassMetadata;
  quickAssignments?: ImportAssignment[];
  onBack: () => void;
  onSaved: (classGroupId: number) => void;
  onDeleted: () => void;
}

export function ClassView({
  classGroupId,
  quickCourse,
  quickMetadata,
  quickAssignments,
  onBack,
  onSaved,
  onDeleted,
}: ClassViewProps) {
  const [detail, setDetail] = useState<ClassDetail | null>(null);
  const [loading, setLoading] = useState(!!classGroupId);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedPartial, setSelectedPartial] = useState<PartialSelection>(1);
  const [activeTab, setActiveTab] = useState<ClassTab>('overview');
  const [studentCarnet, setStudentCarnet] = useState<string | null>(null);
  const initializedPartial = useRef(false);
  const [selectedEvaluation, setSelectedEvaluation] =
    useState<EvaluationSummary | null>(null);

  const load = useCallback(async () => {
    if (!classGroupId) return;
    setLoading(true);
    setError(null);
    try {
      const result = await api.getClass(classGroupId);
      setDetail(result);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo cargar la clase');
    } finally {
      setLoading(false);
    }
  }, [classGroupId]);

  useEffect(() => {
    load();
  }, [load]);

  const course = detail?.course ?? quickCourse ?? null;
  const metadata = detail?.metadata ?? quickMetadata ?? course?.metadata ?? null;
  const isQuick = !detail;

  useEffect(() => {
    initializedPartial.current = false;
  }, [classGroupId]);

  useEffect(() => {
    if (!course || initializedPartial.current) return;
    initializedPartial.current = true;
    if (course.partial1 || course.attendance1) {
      setSelectedPartial(1);
    } else if (course.partial2 || course.attendance2) {
      setSelectedPartial(2);
    } else {
      setSelectedPartial('final');
    }
  }, [course]);

  const partialAnalysis =
    selectedPartial === 1
      ? (course?.partial1 ?? null)
      : selectedPartial === 2
        ? (course?.partial2 ?? null)
        : null;

  const evaluationPartial =
    selectedPartial === 1
      ? (course?.partial1 ?? null)
      : selectedPartial === 2
        ? (course?.partial2 ?? null)
        : (course?.partial2 ?? course?.partial1 ?? null);

  const saveQuick = async () => {
    if (!quickAssignments || quickAssignments.length === 0) return;
    setSaving(true);
    setError(null);
    try {
      const result = await api.commitImport({
        files: quickAssignments,
        persist: true,
      });
      const saved = result.courses.find((item) => item.class_group_id !== null);
      if (saved?.class_group_id) {
        onSaved(saved.class_group_id);
      } else {
        setError('No se pudo guardar la clase.');
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo guardar');
    } finally {
      setSaving(false);
    }
  };

  const removeClass = async () => {
    if (!classGroupId) return;
    if (
      !window.confirm(
        '¿Eliminar esta clase y todos sus datos guardados? Esta acción no se puede deshacer.',
      )
    ) {
      return;
    }
    setSaving(true);
    try {
      await api.deleteClass(classGroupId);
      onDeleted();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'No se pudo eliminar');
    } finally {
      setSaving(false);
    }
  };

  const handleTabChange = (value: string) => {
    const tab = value as ClassTab;
    setActiveTab(tab);
    if (tab === 'evaluations' && selectedPartial === 'final') {
      setSelectedPartial(course?.partial1 ? 1 : course?.partial2 ? 2 : 'final');
    }
  };

  if (loading && !course) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-500 gap-2">
        <Loader2 className="animate-spin" size={18} /> Cargando clase...
      </div>
    );
  }

  if (!course || !metadata) {
    return (
      <div className="space-y-4">
        <Button variant="outline" onClick={onBack} className="gap-2">
          <ArrowLeft size={16} /> Volver
        </Button>
        <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
          {error ?? 'No se encontró la clase.'}
        </div>
      </div>
    );
  }

  const p1Average = course.partial1?.class.overall_average;
  const p2Average = course.partial2?.class.overall_average;

  return (
    <div className="space-y-6">
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
        <div className="space-y-3">
          <Button variant="ghost" size="sm" onClick={onBack} className="gap-1.5 -ml-2">
            <ArrowLeft size={15} /> Biblioteca
          </Button>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-3xl font-black text-slate-900 tracking-tight">
              {classTitle(metadata)}
            </h1>
            {isQuick && (
              <Badge variant="warning" className="uppercase tracking-wide">
                Vista rápida
              </Badge>
            )}
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <Badge variant="secondary">{metadata.period ?? 'Sin periodo'}</Badge>
            <Badge variant="outline">{metadata.course_code ?? 'Sin código'}</Badge>
            <Badge variant="outline">{metadata.group_label ?? 'Sin grupo'}</Badge>
            {metadata.year_label && <Badge variant="outline">{metadata.year_label}</Badge>}
            {metadata.program_label && <Badge variant="info">{metadata.program_label}</Badge>}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <ExportMenu course={course} partial={selectedPartial} />
          {isQuick ? (
            <Button onClick={saveQuick} disabled={saving} className="gap-2">
              {saving ? <Loader2 className="animate-spin" size={16} /> : <Save size={16} />}
              Guardar en historial
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={removeClass}
              disabled={saving}
              className="gap-2 text-rose-600 hover:text-rose-700"
            >
              <Trash2 size={15} /> Eliminar clase
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
          {error}
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <PartialButton
          active={selectedPartial === 1}
          disabled={!course.partial1 && !course.attendance1}
          label="Parcial 1"
          value={fmtNumber(p1Average, 1)}
          onClick={() => setSelectedPartial(1)}
        />
        <PartialButton
          active={selectedPartial === 2}
          disabled={!course.partial2 && !course.attendance2}
          label="Parcial 2"
          value={fmtNumber(p2Average, 1)}
          onClick={() => setSelectedPartial(2)}
        />
        <PartialButton
          active={selectedPartial === 'final'}
          label="Acumulado"
          value={fmtNumber(course.class.average_final, 1)}
          onClick={() => setSelectedPartial('final')}
        />
        <div className="ml-auto self-center text-xs text-slate-400">
          {course.class.student_count} estudiantes ·{' '}
          {selectedPartial === 'final'
            ? 'nota final = (NP1 + NP2) / 2'
            : `máximo ${fmtScore(partialAnalysis?.class.declared_total)} pts`}
        </div>
      </div>

      <Tabs value={activeTab} onValueChange={handleTabChange} className="w-full">
        <TabsList className="bg-slate-200/60 p-1 h-auto flex flex-wrap">
          <TabsTrigger value="overview" className="gap-1.5">
            <BookOpen size={14} /> Resumen
          </TabsTrigger>
          <TabsTrigger value="students" className="gap-1.5">
            <Users size={14} /> Estudiantes
          </TabsTrigger>
          <TabsTrigger value="evaluations" className="gap-1.5">
            <ClipboardList size={14} /> Evaluaciones
          </TabsTrigger>
          <TabsTrigger value="attendance" className="gap-1.5">
            <CalendarCheck size={14} /> Asistencia
          </TabsTrigger>
          <TabsTrigger value="imports" className="gap-1.5">
            <FolderOpen size={14} /> Importaciones
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-5">
          <ClassOverview course={course} partial={selectedPartial} />
        </TabsContent>
        <TabsContent value="students" className="mt-5">
          <StudentsPanel course={course} onSelect={setStudentCarnet} />
        </TabsContent>
        <TabsContent value="evaluations" className="mt-5">
          <EvaluationsPanel
            partial={evaluationPartial}
            onSelect={setSelectedEvaluation}
          />
        </TabsContent>
        <TabsContent value="attendance" className="mt-5">
          <AttendancePanel
            course={course}
            partial={selectedPartial}
            partials={detail?.partials ?? []}
            editable={!isQuick}
            onChanged={load}
          />
        </TabsContent>
        <TabsContent value="imports" className="mt-5">
          <ImportsPanel detail={detail} quickAssignments={quickAssignments} />
        </TabsContent>
      </Tabs>

      <StudentDetailSheet
        course={course}
        carnet={studentCarnet}
        open={!!studentCarnet}
        onClose={() => setStudentCarnet(null)}
      />
      <EvaluationDetailSheet
        evaluation={selectedEvaluation}
        partial={evaluationPartial}
        open={!!selectedEvaluation}
        onClose={() => setSelectedEvaluation(null)}
      />
    </div>
  );
}

function PartialButton({
  active,
  disabled,
  label,
  value,
  onClick,
}: {
  active: boolean;
  disabled?: boolean;
  label: string;
  value: string;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`px-4 py-2 rounded-xl border text-left transition-all ${
        active
          ? 'bg-white border-indigo-300 shadow-sm ring-1 ring-indigo-200'
          : 'bg-white/60 border-slate-200 hover:border-slate-300'
      } ${disabled ? 'opacity-40 cursor-not-allowed' : ''}`}
    >
      <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">
        {label}
      </div>
      <div className="text-lg font-black text-slate-900 leading-tight">{value}</div>
    </button>
  );
}
