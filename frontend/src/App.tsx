import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';

import { DensityProvider } from './context/DensityContext';
import { ToastProvider } from './context/ToastContext';
import { AppShell } from './components/layout/AppShell';
import { LibraryPage } from './pages/LibraryPage';
import { ImportWizard } from './components/views/ImportWizard';
import { ClassDataLayout } from './pages/ClassDataLayout';
import { ClassChrome } from './pages/ClassChrome';
import { ClassOverviewPage } from './pages/ClassOverviewPage';
import { StudentsPage } from './pages/StudentsPage';
import { StudentPage } from './pages/StudentPage';
import { EvaluationsPage } from './pages/EvaluationsPage';
import { EvaluationPage } from './pages/EvaluationPage';
import { AttendancePage } from './pages/AttendancePage';
import { AnalysisPage } from './pages/AnalysisPage';
import { ImportsPage } from './pages/ImportsPage';
import { SettingsView } from './components/views/SettingsView';
import { HelpSection } from './components/views/HelpSection';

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
