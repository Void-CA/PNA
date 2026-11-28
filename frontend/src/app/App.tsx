import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';

import { DensityProvider } from '@/shared/context/DensityContext';
import { ToastProvider } from '@/shared/context/ToastContext';
import { AppShell } from '@/app/shell/AppShell';
import { LibraryPage } from '@/features/classes/library/LibraryPage';
import { ImportWizard } from '@/features/imports/ImportWizard';
import { ClassDataLayout } from '@/features/classes/workspace/ClassDataLayout';
import { ClassChrome } from '@/features/classes/workspace/ClassChrome';
import { ClassOverviewPage } from '@/features/classes/workspace/overview/ClassOverviewPage';
import { StudentsPage } from '@/features/classes/workspace/students/StudentsPage';
import { StudentPage } from '@/features/classes/workspace/students/StudentPage';
import { EvaluationsPage } from '@/features/classes/workspace/evaluations/EvaluationsPage';
import { EvaluationPage } from '@/features/classes/workspace/evaluations/EvaluationPage';
import { AttendancePage } from '@/features/classes/workspace/attendance/AttendancePage';
import { AnalysisPage } from '@/features/classes/workspace/analysis/AnalysisPage';
import { ImportsPage } from '@/features/classes/workspace/imports/ImportsPage';
import { SettingsView } from '@/features/settings/SettingsView';
import { HelpSection } from '@/features/help/HelpSection';

export default function App() {
  return (
    <DensityProvider>
      <ToastProvider>
        <HashRouter>
          <Routes>
            <Route element={<AppShell />}>
              <Route index element={<LibraryPage scope="active" />} />
              <Route path="import" element={<ImportWizard />} />
              <Route path="archive" element={<LibraryPage scope="archived" />} />
              <Route path="settings" element={<SettingsView />} />
              <Route path="help" element={<HelpSection />} />
              <Route path="classes/:classId" element={<ClassDataLayout />}>
                <Route element={<ClassChrome />}>
                  <Route index element={<ClassOverviewPage />} />
                  <Route path="students" element={<StudentsPage />} />
                  <Route path="evaluations" element={<EvaluationsPage />} />
                  <Route path="attendance" element={<AttendancePage />} />
                  <Route path="analysis" element={<AnalysisPage />} />
                  <Route path="imports" element={<ImportsPage />} />
                </Route>
                <Route path="students/:carnet" element={<StudentPage />} />
                <Route
                  path="evaluations/:evaluationId"
                  element={<EvaluationPage />}
                />
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Route>
          </Routes>
        </HashRouter>
      </ToastProvider>
    </DensityProvider>
  );
}
