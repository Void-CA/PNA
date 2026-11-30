import { PageHeader } from '@/shared/components/PageHeader';
import { AboutCard } from './AboutCard';
import { BackupCard } from './BackupCard';
import { PreferencesCard } from './PreferencesCard';
import { RestoreDialog } from './RestoreDialog';
import { useSettingsData } from './useSettingsData';

export function SettingsView() {
  const {
    info,
    loading,
    busy,
    backupInfo,
    restoreOpen,
    restoreStep,
    restoring,
    backup,
    chooseRestore,
    confirmRestore,
    restart,
    closeRestore,
  } = useSettingsData();

  return (
    <div className="max-w-4xl">
      <PageHeader
        eyebrow="Ajustes"
        title="Preferencias y datos"
        description="Controla cómo se ve PNA y cómo proteger tu información."
      />

      <div className="space-y-5">
        <PreferencesCard />
        <BackupCard
          info={info}
          loading={loading}
          busy={busy}
          onBackup={backup}
          onChooseRestore={chooseRestore}
        />
        <AboutCard info={info} />
      </div>

      <RestoreDialog
        open={restoreOpen}
        step={restoreStep}
        backupInfo={backupInfo}
        restoring={restoring}
        onClose={closeRestore}
        onConfirm={confirmRestore}
        onRestart={restart}
      />
    </div>
  );
}
