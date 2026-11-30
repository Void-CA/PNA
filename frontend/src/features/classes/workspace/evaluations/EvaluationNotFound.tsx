import { Button } from '@/shared/ui/button';
import { PageHeader } from '@/shared/components/PageHeader';

export function EvaluationNotFound({
  onBack,
}: {
  onBack: () => void;
}) {
  return (
    <PageHeader
      breadcrumbs={[{ label: 'Inicio', to: '/' }, { label: 'Evaluación' }]}
      title="Evaluación no encontrada"
      actions={
        <Button variant="outline" onClick={onBack}>
          Volver a evaluaciones
        </Button>
      }
    />
  );
}
