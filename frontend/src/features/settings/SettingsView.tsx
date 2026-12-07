import { Link } from 'react-router-dom';
import { ArrowRight, BookOpen, ShieldCheck } from 'lucide-react';

import { Button } from '@/shared/ui/button';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from '@/shared/ui/card';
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
    <div>
      <PageHeader
        eyebrow="Ajustes"
        title="Preferencias y datos"
        description="Controla cómo se ve PNA y cómo proteger tu información. Todo se queda en este equipo."
      />

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <PreferencesCard />
          <BackupCard
            info={info}
            loading={loading}
            busy={busy}
            onBackup={backup}
            onChooseRestore={chooseRestore}
          />
        </div>

        <div className="space-y-5">
          <AboutCard info={info} />

          <Card className="border-indigo-100 bg-indigo-50/40">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white text-indigo-600 ring-1 ring-inset ring-indigo-100">
                  <BookOpen size={16} />
                </span>
                ¿Necesitas ayuda?
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              <p className="text-xs leading-relaxed text-slate-600">
                La guía rápida explica cómo importar, leer los estados y mover
                tus datos a otro equipo.
              </p>
              <Button
                asChild
                variant="outline"
                className="w-full justify-between bg-white"
              >
                <Link to="/help">
                  Abrir guía rápida
                  <ArrowRight size={15} />
                </Link>
              </Button>
              <div className="flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck size={13} className="text-emerald-600" />
                Tus datos no salen de este equipo.
              </div>
            </CardContent>
          </Card>
        </div>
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
