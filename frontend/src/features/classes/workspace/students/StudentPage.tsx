import { useNavigate, useParams } from 'react-router-dom';

import { Alert } from '@/shared/ui/alert';
import { Button } from '@/shared/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/shared/ui/tabs';
import { PageHeader } from '@/shared/components/PageHeader';
import { useToast } from '@/shared/context/ToastContext';
import { useClassData } from '@/features/classes/workspace/ClassDataContext';
import { exportStudentPdf } from './export';
import { StudentHeader } from './StudentHeader';
import { StudentInsightsTab } from './StudentInsightsTab';
import { StudentPartialTab } from './StudentPartialTab';
import { StudentSummaryTab } from './StudentSummaryTab';
import { useStudentPageData } from './useStudentPageData';
import { useStudentTab, type StudentTab } from './useStudentTab';

export function StudentPage() {
  const { carnet = '' } = useParams();
  const { course, classId, detail, selectedPartial } = useClassData();
  const navigate = useNavigate();
  const toast = useToast();
  const decodedCarnet = decodeURIComponent(carnet);
  const { tab, setTab, query } = useStudentTab(selectedPartial);
  const data = useStudentPageData(course, detail, decodedCarnet);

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
      const saved = await exportStudentPdf(
        course,
        data.student.carnet,
        data.projection,
      );
      if (saved) toast.push('Reporte del estudiante generado');
    } catch (caught) {
      toast.push(
        caught instanceof Error ? caught.message : 'No se pudo generar el reporte',
        'error',
      );
    }
  };

  const inconsistencies = detail?.inconsistencies ?? [];

  return (
    <div>
      <StudentHeader
        data={data}
        classId={classId}
        query={query}
        onNavigate={onNavigate}
        onReport={onReport}
      />

      {inconsistencies.length > 0 && (
        <div className="mb-4 space-y-2">
          {inconsistencies.map((item) => (
            <Alert key={item.code} tone="warning" compact>
              {item.message}
            </Alert>
          ))}
        </div>
      )}

      <Tabs value={tab} onValueChange={(value) => setTab(value as StudentTab)}>
        <TabsList className="h-auto flex-wrap justify-start">
          <TabsTrigger value="summary">Resumen</TabsTrigger>
          <TabsTrigger value="partial1">Primer parcial</TabsTrigger>
          <TabsTrigger value="partial2">Segundo parcial</TabsTrigger>
          <TabsTrigger value="insights">Insights</TabsTrigger>
        </TabsList>

        <TabsContent value="summary" className="space-y-5">
          <StudentSummaryTab data={data} />
        </TabsContent>

        <TabsContent value="partial1" className="space-y-5">
          <StudentPartialTab data={data} classId={classId} ordinal={1} />
        </TabsContent>

        <TabsContent value="partial2" className="space-y-5">
          <StudentPartialTab data={data} classId={classId} ordinal={2} />
        </TabsContent>

        <TabsContent value="insights" className="space-y-5">
          <StudentInsightsTab data={data} classId={classId} />
        </TabsContent>
      </Tabs>
    </div>
  );
}
