import { useNavigate, useParams } from 'react-router-dom';

import { Button } from '@/shared/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { PageHeader } from '@/shared/components/PageHeader';
import { useToast } from '@/shared/context/ToastContext';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { exportStudentPdf } from './export';
import { StudentAttendanceTab } from './StudentAttendanceTab';
import { StudentGradesTab } from './StudentGradesTab';
import { StudentHeader } from './StudentHeader';
import { StudentSummaryTab } from './StudentSummaryTab';
import { useStudentPageData } from './useStudentPageData';
import { useStudentTab } from './useStudentTab';

export function StudentPage() {
  const { carnet = '' } = useParams();
  const { course, classId, selectedPartial } = useClassData();
  const navigate = useNavigate();
  const toast = useToast();
  const decodedCarnet = decodeURIComponent(carnet);
  const { tab, setTab, tabLink, query } = useStudentTab();
  const data = useStudentPageData(course, decodedCarnet, selectedPartial);

  if (!course || !data) {
    return (
      <PageHeader
        breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Estudiante' }]}
        title="Estudiante no encontrado"
        actions={
          <Button
            variant="outline"
            onClick={() => navigate(`/classes/${classId}/students${query}`)}
          >
            Volver a estudiantes
          </Button>
        }
      />
    );
  }

  const onNavigate = (targetCarnet: string) =>
    navigate(
      `/classes/${classId}/students/${encodeURIComponent(targetCarnet)}${query}`,
    );

  const onReport = async () => {
    try {
      const saved = await exportStudentPdf(course, data.student.carnet);
      if (saved) toast.push('Reporte del estudiante generado');
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo generar el reporte',
        'error',
      );
    }
  };

  return (
    <div>
      <StudentHeader
        data={data}
        classId={classId}
        query={query}
        onNavigate={onNavigate}
        onReport={onReport}
      />

      <Tabs value={tab} onValueChange={(value) => setTab(value as typeof tab)}>
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="summary">Resumen</TabsTrigger>
          <TabsTrigger value="grades">Notas</TabsTrigger>
          <TabsTrigger value="attendance">Asistencia</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="space-y-5">
          <StudentSummaryTab
            data={data}
            classId={classId}
            selectedPartial={selectedPartial}
            tabLink={tabLink}
          />
        </TabsContent>

        <TabsContent value="grades" className="space-y-5">
          <StudentGradesTab data={data} classId={classId} />
        </TabsContent>

        <TabsContent value="attendance" className="space-y-5">
          <StudentAttendanceTab data={data} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
