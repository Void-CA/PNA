import { useNavigate } from 'react-router-dom';

import { ImportWizardEmpty } from './ImportWizardEmpty';
import { ImportWizardReview } from './ImportWizardReview';
import { useImportWizard } from './useImportWizard';

export function ImportWizard() {
  const navigate = useNavigate();
  const wizard = useImportWizard();
  const { preview } = wizard;

  if (!preview) {
    return (
      <ImportWizardEmpty
        error={wizard.error}
        busy={wizard.busy}
        onPickFiles={wizard.pickFiles}
        onBack={() => navigate('/')}
      />
    );
  }

  return <ImportWizardReview wizard={wizard} preview={preview} />;
}
